import type {DocumentTypeId, SubjectId} from './ndhtexCatalog';
import {loadRawMainTemplate} from './ndhtexLoader';

export interface SubjectExamMeta {
  so: string;
  truong: string;
  kyThi: string;
  mon: string;
  thoiGian: string;
  maDe: string;
  vietTat: string;
}

export const SUBJECT_EXAM_META: Record<SubjectId, SubjectExamMeta> = {
  vatli: {
    so: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
    truong: 'TRƯỜNG THPT ABC',
    kyThi: 'ĐỀ THI THỬ TỐT NGHIỆP THPT -- NĂM HỌC 2026 -- 2027',
    mon: 'VẬT LÍ',
    thoiGian: '50 phút',
    maDe: '0201',
    vietTat: 'NDH',
  },
  cncn: {
    so: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
    truong: 'TRƯỜNG THPT ABC',
    kyThi: 'ĐỀ THI THỬ TỐT NGHIỆP THPT -- NĂM HỌC 2026 -- 2027',
    mon: 'CÔNG NGHỆ CÔNG NGHIỆP',
    thoiGian: '50 phút',
    maDe: '0901',
    vietTat: 'NDH',
  },
  cnnn: {
    so: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
    truong: 'TRƯỜNG THPT ABC',
    kyThi: 'ĐỀ THI THỬ TỐT NGHIỆP THPT -- NĂM HỌC 2026 -- 2027',
    mon: 'CÔNG NGHỆ NÔNG NGHIỆP',
    thoiGian: '50 phút',
    maDe: '0902',
    vietTat: 'NDH',
  },
};

const TEMPLATE_URLS: Record<SubjectId, string> = {
  vatli: '/templates/main-3.tex',
  cncn: '/templates/main-1.tex',
  cnnn: '/templates/main-2.tex',
};

/**
 * Tách riêng phần nội dung câu hỏi từ tệp `public/templates/main-*.tex`
 * (từ `\ndhphan{I}` đến trước `\ndhhet`) để tách hẳn nội dung môn học khỏi phần giao diện.
 */
function extractExamQuestionsBody(rawTex: string): string | null {
  const start = rawTex.indexOf('\\ndhphan{I}');
  const end = rawTex.indexOf('\\ndhhet');
  if (start === -1 || end === -1 || end <= start) return null;
  return rawTex.slice(start, end).trim();
}

/**
 * Nội dung đề thi rút gọn (đủ cả 3 phần: TN nhiều lựa chọn, Đúng/Sai, Trả lời ngắn + lời giải)
 * dùng làm dự phòng hoặc dùng cho trình kiểm thử giao diện chế độ phát triển.
 */
export const COMPACT_EXAM_BODY_BY_SUBJECT: Record<SubjectId, string> = {
  vatli: String.raw`\ndhphan{I}{Câu trắc nghiệm nhiều phương án lựa chọn.}{Thí sinh trả lời từ câu 1 đến câu 2. Mỗi câu hỏi thí sinh chỉ chọn một phương án.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-mc]
\begin{ex}%[12VL1N1-1]
Nhiệt lượng $Q$ cần truyền cho một vật có khối lượng $m$, nhiệt dung riêng $c$ để nhiệt độ của vật tăng thêm $\Delta T$ được tính bằng công thức
\choice
{$Q = \dfrac{mc}{\Delta T}$}
{\True $Q = mc\Delta T$}
{$Q = \dfrac{c\Delta T}{m}$}
{$Q = m\Delta T$}
\loigiai{Công thức tính nhiệt lượng thu vào khi vật tăng nhiệt độ là $Q = mc\Delta T$.}
\end{ex}
\begin{ex}%[12VL2N1-1]
Trong quá trình đẳng nhiệt của một lượng khí lí tưởng xác định, mối liên hệ giữa áp suất $p$ và thể tích $V$ là
\choice
{\True $pV = \text{hằng số}$}
{$\dfrac{p}{V} = \text{hằng số}$}
{$p + V = \text{hằng số}$}
{$p^2V = \text{hằng số}$}
\loigiai{Theo định luật Boyle, ở nhiệt độ không đổi thì tích $pV$ luôn không đổi.}
\end{ex}
\Closesolutionfile{ans}

\ndhphan{II}{Câu trắc nghiệm đúng sai.}{Thí sinh trả lời câu 1. Trong mỗi ý a), b), c), d), thí sinh chọn đúng hoặc sai.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-tf]
\begin{ex}%[12VL1V1-1]
Một ấm điện công suất $P = 1500\text{ W}$ dùng để đun sôi $1{,}5\text{ kg}$ nước từ $20^\circ\text{C}$ lên $100^\circ\text{C}$, biết $c = 4200\text{ J/(kg}\cdot\text{K)}$ và hiệu suất $80\%$.
\choiceTF[t]
{\True Độ tăng nhiệt độ của nước là $\Delta T = 80\text{ K}$}
{\True Nhiệt lượng có ích mà nước thu vào để sôi là $504\text{ kJ}$}
{Điện năng mà ấm tiêu thụ trong quá trình đun nước là $504\text{ kJ}$}
{\True Thời gian để đun sôi lượng nước trên là $7\text{ phút}$}
\loigiai{
\begin{itemchoice}
\itemch $\Delta T = 100 - 20 = 80\text{ K}$.
\itemch $Q_{\text{ích}} = mc\Delta T = 1{,}5\cdot 4200\cdot 80 = 504\text{ kJ}$.
\itemch $A = Q_{\text{ích}} / 0{,}8 = 630\text{ kJ}$.
\itemch $t = 630\,000 / 1500 = 420\text{ s} = 7\text{ phút}$.
\end{itemchoice}}
\end{ex}
\Closesolutionfile{ans}

\ndhphan{III}{Câu trắc nghiệm trả lời ngắn.}{Thí sinh trả lời câu 1.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-sa]
\begin{ex}%[12VL1V2-1]
Cần cung cấp nhiệt lượng bao nhiêu kilôjun ($\mathrm{kJ}$) để làm nóng $2\text{ kg}$ nhôm từ $20^\circ\text{C}$ lên $45^\circ\text{C}$? Biết nhiệt dung riêng của nhôm là $880\text{ J/(kg}\cdot\text{K)}$.
\shortans[oly]{44}
\loigiai{$Q = mc\Delta t = 2 \cdot 880 \cdot (45 - 20) = 44\,000\text{ J} = 44\text{ kJ}$.}
\end{ex}
\Closesolutionfile{ans}`,

  cncn: String.raw`\ndhphan{I}{Câu trắc nghiệm nhiều phương án lựa chọn.}{Thí sinh trả lời từ câu 1 đến câu 2. Mỗi câu hỏi thí sinh chỉ chọn một phương án.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-mc]
\begin{ex}%[12CN1N1-1]
Khi nối nguồn điện xoay chiều ba pha hình sao ($Y$) có dây trung tính, mối liên hệ giữa điện áp dây $U_d$ và điện áp pha $U_p$ là
\choice
{$U_d = U_p$}
{\True $U_d = \sqrt{3}\,U_p$}
{$U_d = 3U_p$}
{$U_d = \dfrac{U_p}{\sqrt{3}}$}
\loigiai{Với cách nối hình sao, $I_d = I_p$ và $U_d = \sqrt{3}\,U_p$.}
\end{ex}
\begin{ex}%[12CN3N1-1]
Đầu ra của cổng NAND hai đầu vào $A = 1$, $B = 1$ có giá trị logic là
\choice
{\True $0$}
{$1$}
{$2$}
{Không xác định}
\loigiai{Cổng NAND là phủ định của AND: $Y = \overline{A \cdot B} = \overline{1 \cdot 1} = 0$.}
\end{ex}
\Closesolutionfile{ans}

\ndhphan{II}{Câu trắc nghiệm đúng sai.}{Thí sinh trả lời câu 1. Trong mỗi ý a), b), c), d), thí sinh chọn đúng hoặc sai.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-tf]
\begin{ex}%[12CN1V1-1]
Một mạch điện xoay chiều ba pha đối xứng có điện áp dây $U_d = 380\text{ V}$ cấp cho tải ba pha đối xứng gồm ba điện trở $R = 44\,\Omega$ mắc hình sao ($Y$).
\choiceTF[t]
{\True Điện áp pha đặt lên mỗi điện trở của tải xấp xỉ bằng $220\text{ V}$}
{\True Cường độ dòng điện pha chạy qua mỗi điện trở bằng $5\text{ A}$}
{Vì tải mắc hình sao nên cường độ dòng điện dây lớn gấp $\sqrt{3}$ lần dòng điện pha}
{\True Tổng công suất tiêu thụ của tải ba pha xấp xỉ bằng $3{,}3\text{ kW}$}
\loigiai{
\begin{itemchoice}
\itemch $U_p = U_d / \sqrt{3} \approx 220\text{ V}$.
\itemch $I_p = U_p / R = 220 / 44 = 5\text{ A}$.
\itemch Nối hình sao nên $I_d = I_p = 5\text{ A}$.
\itemch $P = 3 U_p I_p = 3 \cdot 220 \cdot 5 = 3{,}3\text{ kW}$.
\end{itemchoice}}
\end{ex}
\Closesolutionfile{ans}`,

  cnnn: String.raw`\ndhphan{I}{Câu trắc nghiệm nhiều phương án lựa chọn.}{Thí sinh trả lời từ câu 1 đến câu 2. Mỗi câu hỏi thí sinh chỉ chọn một phương án.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-mc]
\begin{ex}%[12CN5N1-1]
Theo mục đích sử dụng chủ yếu ở Việt Nam, rừng được phân chia thành ba loại cơ bản nào sau đây?
\choice
{\True Rừng đặc dụng, rừng phòng hộ và rừng sản xuất}
{Rừng tự nhiên, rừng trồng và rừng ven đô}
{Rừng lá rộng, rừng lá kim và rừng ngập mặn}
{Rừng gỗ lớn, rừng tre nứa và rừng cây ăn quả}
\loigiai{Luật Lâm nghiệp phân loại rừng thành 3 loại: rừng đặc dụng, rừng phòng hộ và rừng sản xuất.}
\end{ex}
\begin{ex}%[12CN6N2-1]
Khoảng giá trị pH của nước ao nuôi thích hợp nhất đối với đa số các loài cá nước ngọt và tôm nuôi phổ biến ở Việt Nam là
\choice
{$3{,}5\text{ -- }5{,}0$}
{\True $6{,}5\text{ -- }8{,}5$}
{$9{,}5\text{ -- }11{,}0$}
{$1{,}0\text{ -- }3{,}0$}
\loigiai{Khoảng $\mathrm{pH}$ từ $6{,}5$ đến $8{,}5$ giúp thuỷ sản sinh trưởng ổn định.}
\end{ex}
\Closesolutionfile{ans}

\ndhphan{II}{Câu trắc nghiệm đúng sai.}{Thí sinh trả lời câu 1. Trong mỗi ý a), b), c), d), thí sinh chọn đúng hoặc sai.}
\setcounter{ex}{0}\setcounter{bt}{0}
\Opensolutionfile{ans}[ans-de-tf]
\begin{ex}%[12CN6V1-1]
Một trang trại nuôi tôm thẻ chân trắng thâm canh đo nước ao lúc 5 giờ sáng thu được: nhiệt độ $28^\circ\text{C}$, $\mathrm{pH} = 7{,}8$, oxy hoà tan $\mathrm{DO} = 2{,}4\text{ mg/L}$ và tôm có biểu hiện nổi đầu.
\choiceTF[t]
{\True Giá trị nhiệt độ $28^\circ\text{C}$ và $\mathrm{pH} = 7{,}8$ nằm trong khoảng thích hợp cho tôm sinh trưởng}
{\True Hàm lượng oxy hoà tan $\mathrm{DO} = 2{,}4\text{ mg/L}$ đang ở mức thấp, là nguyên nhân làm tôm nổi đầu}
{Khi tôm nổi đầu do thiếu oxy, cần tăng gấp đôi khẩu phần thức ăn ngay lập tức}
{\True Trang trại cần tăng cường chạy quạt nước, sục khí đáy và giảm lượng thức ăn}
\loigiai{
\begin{itemchoice}
\itemch Nhiệt độ tối ưu $26\text{--}30^\circ\text{C}$, $\mathrm{pH}$ thích hợp $7{,}5\text{--}8{,}5$.
\itemch Tôm nuôi thâm canh cần $\mathrm{DO} \ge 4\text{ mg/L}$.
\itemch Cho ăn thêm sẽ làm tiêu hao oxy và tăng khí độc $\mathrm{NH_3}$.
\itemch Chạy quạt nước cung cấp oxy khẩn cấp cho ao nuôi.
\end{itemchoice}}
\end{ex}
\Closesolutionfile{ans}`,
};

export async function loadSubjectExamBody(subject: SubjectId): Promise<string> {
  const raw = await loadRawMainTemplate(TEMPLATE_URLS[subject]);
  if (raw) {
    const extracted = extractExamQuestionsBody(raw);
    if (extracted) return extracted;
  }
  return COMPACT_EXAM_BODY_BY_SUBJECT[subject];
}

export interface NonExamSubjectPayload {
  headerLeft: string;
  headerRight: string;
  topLabel: string;
  title: string;
  subtitle: string;
  author: string;
  orgYear: string;
  body: string;
}

const PHIEU_CA_NHAN_CONTENT: Record<SubjectId, NonExamSubjectPayload> = {
  vatli: {
    headerLeft: 'VẬT LÍ 12 -- PHIẾU CÁ NHÂN',
    headerRight: 'Chủ đề: Vật lí nhiệt',
    topLabel: 'PHIẾU LUYỆN TẬP CÁ NHÂN -- VẬT LÍ 12',
    title: 'ĐỊNH LUẬT I NHIỆT ĐỘNG LỰC HỌC & NHIỆT DUNG RIÊNG',
    subtitle: 'Rèn luyện kĩ năng tính toán nhiệt lượng và nội năng',
    author: 'Tổ Vật lí',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Câu hỏi trắc nghiệm kiểm tra nhanh}
\begin{ex}
Một khối khí nhận nhiệt lượng $Q = 400\text{ J}$ và thực hiện công $150\text{ J}$ lên môi trường ngoài. Độ biến thiên nội năng $\Delta U$ của khối khí bằng
\choice
{$550\text{ J}$}
{\True $250\text{ J}$}
{$-250\text{ J}$}
{$-550\text{ J}$}
\loigiai{$\Delta U = A + Q = -150 + 400 = 250\text{ J}$.}
\end{ex}

\begin{ex}
Nhiệt dung riêng của nước là $4200\text{ J/(kg}\cdot\text{K)}$. Nhiệt lượng cần để làm nóng $0{,}5\text{ kg}$ nước tăng thêm $10^\circ\text{C}$ bằng bao nhiêu kilôjun ($\mathrm{kJ}$)?
\shortans[oly]{21}
\loigiai{$Q = mc\Delta t = 0{,}5 \cdot 4200 \cdot 10 = 21\,000\text{ J} = 21\text{ kJ}$.}
\end{ex}

\ndhmuc{Bài tập tự luận ngắn}
\begin{bt}
Dùng bếp điện công suất $1200\text{ W}$ có hiệu suất $75\%$ để đun sôi $1{,}5\text{ kg}$ nước từ $20^\circ\text{C}$ lên $100^\circ\text{C}$. Tính thời gian đun sôi lượng nước trên.
\end{bt}`,
  },
  cncn: {
    headerLeft: 'CÔNG NGHỆ CÔNG NGHIỆP 12 -- PHIẾU CÁ NHÂN',
    headerRight: 'Chủ đề: Mạch điện xoay chiều ba pha',
    topLabel: 'PHIẾU LUYỆN TẬP CÁ NHÂN -- CÔNG NGHỆ CÔNG NGHIỆP',
    title: 'MẠCH ĐIỆN BA PHA VÀ LINH KIỆN ĐIỆN TỬ',
    subtitle: 'Củng cố tính toán mạch ba pha hình sao và điện tử số',
    author: 'Tổ Công nghệ',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Câu hỏi trắc nghiệm kiểm tra nhanh}
\begin{ex}
Khi tải ba pha đối xứng nối hình sao ($Y$) vào lưới điện $380/220\text{ V}$, điện áp đặt lên mỗi pha tải là
\choice
{\True $220\text{ V}$}
{$380\text{ V}$}
{$110\text{ V}$}
{$660\text{ V}$}
\loigiai{Khi nối hình sao, $U_p = U_d / \sqrt{3} \approx 220\text{ V}$.}
\end{ex}

\begin{ex}
Một điện trở $4$ vòng màu có thứ tự: Nâu -- Đen -- Đỏ -- Nhũ vàng. Giá trị điện trở danh định bằng bao nhiêu $\mathrm{k}\Omega$?
\shortans[oly]{1}
\loigiai{Nâu $= 1$, Đen $= 0$, Đỏ $= \times 10^2 \Rightarrow R = 1000\,\Omega = 1\text{ k}\Omega$.}
\end{ex}

\ndhmuc{Bài tập tự luận ngắn}
\begin{bt}
Một tải ba pha đối xứng gồm ba điện trở $R = 44\,\Omega$ nối hình sao vào lưới điện $U_d = 380\text{ V}$. Tính cường độ dòng điện pha, dòng điện dây và tổng công suất tiêu thụ của tải.
\end{bt}`,
  },
  cnnn: {
    headerLeft: 'CÔNG NGHỆ NÔNG NGHIỆP 12 -- PHIẾU CÁ NHÂN',
    headerRight: 'Chủ đề: Quản lí môi trường nuôi thuỷ sản',
    topLabel: 'PHIẾU LUYỆN TẬP CÁ NHÂN -- CÔNG NGHỆ NÔNG NGHIỆP',
    title: 'LÂM NGHIỆP BỀN VỮNG & MÔI TRƯỜNG NUÔI THUỶ SẢN',
    subtitle: 'Kiểm tra đánh giá chỉ tiêu chất lượng nước ao nuôi',
    author: 'Tổ Công nghệ',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Câu hỏi trắc nghiệm kiểm tra nhanh}
\begin{ex}
Thông số nào sau đây biểu thị hàm lượng khí oxy hoà tan trong nước ao nuôi thuỷ sản?
\choice
{Độ kiềm}
{\True DO (Dissolved Oxygen)}
{Độ mặn}
{Độ đục}
\loigiai{DO là chỉ tiêu quyết định khả năng hô hấp của tôm, cá trong ao nuôi.}
\end{ex}

\begin{ex}
Trong mô hình nuôi tôm thẻ chân trắng thâm canh, ngưỡng $\mathrm{DO}$ tối thiểu nên duy trì (theo $\mathrm{mg/L}$) là bao nhiêu?
\shortans[oly]{4}
\loigiai{Tôm nuôi thâm canh cần duy trì $\mathrm{DO} \ge 4\text{ mg/L}$.}
\end{ex}

\ndhmuc{Bài tập tự luận ngắn}
\begin{bt}
Phân tích nguyên nhân tôm nổi đầu vào lúc sáng sớm khi trời âm u và đề xuất ba biện pháp xử lí khẩn cấp cho ao nuôi.
\end{bt}`,
  },
};

const DE_CUONG_CONTENT: Record<SubjectId, NonExamSubjectPayload> = {
  vatli: {
    headerLeft: 'ĐỀ CƯƠNG ÔN TẬP VẬT LÍ 12',
    headerRight: 'Chương 2: Khí lí tưởng',
    topLabel: 'ĐỀ CƯƠNG ÔN TẬP -- MÔN VẬT LÍ',
    title: 'KHÍ LÍ TƯỞNG VÀ CÁC ĐẲNG QUÁ TRÌNH',
    subtitle: 'Tóm tắt lí thuyết trọng tâm, phương pháp giải và bài tập vận dụng',
    author: 'Tổ Vật lí',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Kiến thức trọng tâm}
\begin{ndhdinhnghia}[Phương trình trạng thái khí lí tưởng]
Với một lượng khí lí tưởng xác định ($n$ mol), áp suất $p$, thể tích $V$ và nhiệt độ tuyệt đối $T$ liên hệ bởi:
\[
  \frac{pV}{T} = nR = \text{hằng số}, \qquad R \approx 8{,}31\text{ J/(mol}\cdot\text{K)}.
\]
\end{ndhdinhnghia}

\begin{ndhghinho}[Ba đẳng quá trình cơ bản]
\begin{itemize}
  \item Đẳng nhiệt ($T = \text{const}$): $p_1 V_1 = p_2 V_2$ (Định luật Boyle).
  \item Đẳng áp ($p = \text{const}$): $\dfrac{V_1}{T_1} = \dfrac{V_2}{T_2}$ (Định luật Charles).
  \item Đẳng tích ($V = \text{const}$): $\dfrac{p_1}{T_1} = \dfrac{p_2}{T_2}$.
\end{itemize}
\end{ndhghinho}

\begin{ndhphuongphap}[Giải bài toán biến đổi trạng thái]
Bước 1: Xác định thông số $(p_1, V_1, T_1)$ và $(p_2, V_2, T_2)$ (đổi nhiệt độ sang Kelvin: $T(\text{K}) = t(^\circ\text{C}) + 273$).\\
Bước 2: Nhận diện đẳng quá trình hoặc áp dụng trực tiếp phương trình Clapeyron $pV = nRT$.
\end{ndhphuongphap}

\ndhmuc{Bài tập vận dụng}
\begin{ex}
Một lượng khí lí tưởng ở $27^\circ\text{C}$ có thể tích $6\text{ lít}$ và áp suất $2\text{ atm}$. Nén đẳng nhiệt để thể tích giảm còn $3\text{ lít}$, áp suất của khí khi đó là
\choice
{$1\text{ atm}$}
{$2\text{ atm}$}
{\True $4\text{ atm}$}
{$6\text{ atm}$}
\loigiai{Áp dụng định luật Boyle: $p_2 = \dfrac{p_1 V_1}{V_2} = \dfrac{2 \cdot 6}{3} = 4\text{ atm}$.}
\end{ex}

\begin{ex}
Xét một khối khí lí tưởng chứa $2\text{ mol}$ ở $T = 300\text{ K}$ và $p = 10^5\text{ Pa}$ (lấy $R = 8{,}31\text{ J/(mol}\cdot\text{K)}$).
\choiceTF[t]
{\True Thể tích của khối khí xấp xỉ bằng $49{,}9\text{ lít}$}
{\True Nếu tăng nhiệt độ đẳng tích lên $600\text{ K}$ thì áp suất tăng gấp đôi}
{Động năng tịnh tiến trung bình của phân tử khí phụ thuộc vào bản chất chất khí}
{\True Khi dãn đẳng nhiệt, áp suất của khối khí giảm tỉ lệ nghịch với thể tích}
\loigiai{
\begin{itemchoice}
\itemch $V = nRT/p \approx 0{,}04986\text{ m}^3 \approx 49{,}9\text{ lít}$.
\itemch Quá trình đẳng tích: $p \propto T$.
\itemch $E_d = \frac{3}{2}kT$ chỉ phụ thuộc nhiệt độ tuyệt đối $T$.
\itemch Theo định luật Boyle, $p \propto 1/V$.
\end{itemchoice}}
\end{ex}`,
  },
  cncn: {
    headerLeft: 'ĐỀ CƯƠNG ÔN TẬP CÔNG NGHỆ CÔNG NGHIỆP 12',
    headerRight: 'Chuyên đề: Điện tử số & Vi điều khiển',
    topLabel: 'ĐỀ CƯƠNG ÔN TẬP -- CÔNG NGHỆ CÔNG NGHIỆP',
    title: 'CỔNG LOGIC CƠ BẢN VÀ ỨNG DỤNG VI ĐIỀU KHIỂN',
    subtitle: 'Hệ thống hoá hàm logic, bảng chân lí và cấu trúc vi điều khiển',
    author: 'Tổ Công nghệ',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Kiến thức trọng tâm}
\begin{ndhdinhnghia}[Cổng logic cơ bản]
Cổng logic là mạch điện tử số thực hiện các phép toán đại số Boole trên tín hiệu nhị phân ($0$ và $1$):
\begin{itemize}
  \item Cổng AND: $Y = A \cdot B$ (chỉ bằng $1$ khi $A = 1$ và $B = 1$).
  \item Cổng OR: $Y = A + B$ (bằng $1$ khi có ít nhất một đầu vào bằng $1$).
  \item Cổng NOT: $Y = \overline{A}$ (đảo trạng thái logic).
\end{itemize}
\end{ndhdinhnghia}

\begin{ndhchuy}[An toàn khi ghép nối tải với vi điều khiển]
Chân GPIO của vi điều khiển chỉ cấp dòng tối đa vài chục $\mathrm{mA}$. Khi điều khiển tải công suất lớn (động cơ, máy bơm, đèn $220\text{ V}$) bắt buộc dùng mạch cách li qua rơ-le hoặc transistor/MOSFET công suất.
\end{ndhchuy}

\ndhmuc{Bài tập vận dụng}
\begin{ex}
Đầu ra của cổng OR hai đầu vào $A = 0$, $B = 1$ có giá trị logic là
\choice
{$0$}
{\True $1$}
{Không xác định}
{Dao động liên tục}
\loigiai{$Y = A + B = 0 + 1 = 1$.}
\end{ex}`,
  },
  cnnn: {
    headerLeft: 'ĐỀ CƯƠNG ÔN TẬP CÔNG NGHỆ NÔNG NGHIỆP 12',
    headerRight: 'Chuyên đề: Lâm nghiệp & Thuỷ sản công nghệ cao',
    topLabel: 'ĐỀ CƯƠNG ÔN TẬP -- CÔNG NGHỆ NÔNG NGHIỆP',
    title: 'QUẢN LÍ RỪNG BỀN VỮNG VÀ CÔNG NGHỆ NUÔI THUỶ SẢN',
    subtitle: 'Tổng hợp kiến thức trọng tâm mô hình FSC, RAS và Biofloc',
    author: 'Tổ Công nghệ',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Kiến thức trọng tâm}
\begin{ndhdinhnghia}[Hệ thống nuôi thuỷ sản tuần hoàn (RAS)]
RAS (Recirculating Aquaculture System) là mô hình nuôi thâm canh trong bể khép kín, nước thải được xử lí qua hệ thống lọc cơ học -- sinh học -- khử trùng rồi tái sử dụng trở lại bể nuôi.
\end{ndhdinhnghia}

\begin{ndhghinho}[Chỉ tiêu môi trường nước ao nuôi chuẩn]
\begin{itemize}
  \item Nhiệt độ thích hợp: $25\text{--}30^\circ\text{C}$.
  \item Độ $\mathrm{pH}$: $6{,}5\text{--}8{,}5$ (biến động ngày đêm không quá $0{,}5$).
  \item Oxy hoà tan ($\mathrm{DO}$): $\ge 4\text{ mg/L}$ đối với tôm nuôi thâm canh.
\end{itemize}
\end{ndhghinho}

\ndhmuc{Bài tập vận dụng}
\begin{ex}
Vai trò chủ yếu của hạt bông sinh học trong công nghệ Biofloc nuôi tôm là
\choice
{\True chuyển hoá chất thải chứa đạm thành sinh khối vi sinh làm thức ăn bổ sung cho tôm}
{tăng độ mặn của nước ao nuôi}
{thay thế hoàn toàn việc sục khí trong ao}
{làm tăng nồng độ khí độc $\mathrm{NH_3}$}
\loigiai{Biofloc vừa làm sạch nước nhờ vi sinh dị dưỡng vừa cung cấp nguồn đạm sinh học giúp giảm FCR.}
\end{ex}`,
  },
};

const PHIEU_HOC_TAP_CONTENT: Record<SubjectId, NonExamSubjectPayload> = {
  vatli: {
    headerLeft: 'PHIẾU HỌC TẬP VẬT LÍ 12',
    headerRight: 'Bài: Cảm ứng điện từ',
    topLabel: 'PHIẾU HỌC TẬP TRÊN LỚP -- VẬT LÍ 12',
    title: 'TỪ THÔNG VÀ SUẤT ĐIỆN ĐỘNG CẢM ỨNG',
    subtitle: 'Hoạt động nhóm khám phá định luật Faraday và quy tắc Lenz',
    author: 'Tổ Vật lí',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Hoạt động 1: Điền khuyết công thức nền tảng}
\noindent 1. Từ thông qua khung dây gồm $N$ vòng, diện tích mỗi vòng $S$ đặt trong từ trường đều $\vec{B}$ là:
$\Phi =$ \ndhtrong[3.2cm], đơn vị SI là \ndhtrong[2.2cm].\par\smallskip
\noindent 2. Độ lớn suất điện động cảm ứng theo định luật Faraday:
$|e_c| =$ \ndhtrong[3.4cm].

\begin{ndhluuy}[Góc $\alpha$ trong công thức từ thông]
$\alpha$ là góc hợp bởi vectơ cảm ứng từ $\vec{B}$ và vectơ pháp tuyến $\vec{n}$ của mặt phẳng khung dây (không phải góc với mặt phẳng khung dây).
\end{ndhluuy}

\ndhmuc{Hoạt động 2: Thảo luận nhóm và ghi kết quả}
\begin{ex}
Một khung dây gồm $100$ vòng, diện tích mỗi vòng $20\text{ cm}^2$, đặt vuông góc với đường sức từ trường đều. Trong $0{,}2\text{ s}$, cảm ứng từ giảm từ $0{,}6\text{ T}$ về $0{,}1\text{ T}$. Độ lớn suất điện động cảm ứng trong khung bằng bao nhiêu vôn?
\shortans[oly]{0,5}
\loigiai{$|e_c| = N S \left|\dfrac{\Delta B}{\Delta t}\right| = 100 \cdot 20 \cdot 10^{-4} \cdot \dfrac{0{,}5}{0{,}2} = 0{,}5\text{ V}$.}
\end{ex}

\noindent\textbf{Trình bày tóm tắt các bước tính của nhóm:}
\ndhdong{4}`,
  },
  cncn: {
    headerLeft: 'PHIẾU HỌC TẬP CÔNG NGHỆ CÔNG NGHIỆP 12',
    headerRight: 'Bài: Mạch khuếch đại thuật toán (Op-Amp)',
    topLabel: 'PHIẾU HỌC TẬP TRÊN LỚP -- CÔNG NGHỆ CÔNG NGHIỆP',
    title: 'KHẢO SÁT MẠCH ĐIỆN TỬ TƯƠNG TỰ VÀ AN TOÀN ĐIỆN',
    subtitle: 'Thực hành đọc trị số linh kiện và phân tích sơ đồ mạch',
    author: 'Tổ Công nghệ',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Hoạt động 1: Nhận diện linh kiện và chức năng}
\noindent 1. Linh kiện chỉ cho dòng điện đi qua theo một chiều từ anode sang cathode là \ndhtrong[3cm].\par\smallskip
\noindent 2. Thiết bị tự động ngắt mạch khi quá tải hoặc ngắn mạch trong lưới hạ áp là \ndhtrong[3cm].

\begin{ndhghinho}[Quy tắc an toàn điện]
Luôn kiểm tra tiếp địa vỏ kim loại và sử dụng aptomat chống dòng rò (RCBO) cho các thiết bị công suất lớn trong gia đình và xưởng thực hành.
\end{ndhghinho}

\ndhmuc{Hoạt động 2: Bài tập nhanh tại lớp}
\begin{ex}
Một điện trở $4$ vòng màu: Đỏ -- Tím -- Nâu -- Nhũ vàng có trị số danh định là
\choice
{$27\,\Omega \pm 5\%$}
{\True $270\,\Omega \pm 5\%$}
{$2{,}7\text{ k}\Omega \pm 5\%$}
{$270\,\Omega \pm 10\%$}
\loigiai{Đỏ $=2$, Tím $=7$, Nâu $=\times 10^1$, Nhũ vàng $=\pm 5\% \Rightarrow 270\,\Omega \pm 5\%$.}
\end{ex}

\noindent\textbf{Ghi chú thảo luận của nhóm:}
\ndhdong{4}`,
  },
  cnnn: {
    headerLeft: 'PHIẾU HỌC TẬP CÔNG NGHỆ NÔNG NGHIỆP 12',
    headerRight: 'Bài: Phòng trị bệnh tổng hợp cho thuỷ sản',
    topLabel: 'PHIẾU HỌC TẬP TRÊN LỚP -- CÔNG NGHỆ NÔNG NGHIỆP',
    title: 'CHẨN ĐOÁN MÔI TRƯỜNG AO NUÔI & PHÒNG BỆNH TỔNG HỢP',
    subtitle: 'Hoạt động nhóm phân tích tình huống thực tế tại trang trại',
    author: 'Tổ Công nghệ',
    orgYear: 'Năm học 2026 -- 2027',
    body: String.raw`\ndhmuc{Hoạt động 1: Hoàn thành bảng chỉ tiêu môi trường nước}
\noindent 1. Khoảng $\mathrm{pH}$ thích hợp cho cá nước ngọt và tôm nuôi là \ndhtrong[2.8cm].\par\smallskip
\noindent 2. Nguyên tắc hàng đầu trong quản lí dịch bệnh thuỷ sản bền vững là lấy \ndhtrong[3.2cm] làm chính.

\begin{ndhluuy}[Truy xuất nguồn gốc VietGAP]
Ghi chép nhật kí nuôi đầy đủ và tuân thủ thời gian ngừng sử dụng thuốc trước khi thu hoạch là điều kiện bắt buộc để xuất khẩu thuỷ sản.
\end{ndhluuy}

\ndhmuc{Hoạt động 2: Xử lí tình huống}
\begin{ex}
Hành vi nào sau đây góp phần bảo vệ và tái tạo nguồn lợi thuỷ sản tự nhiên?
\choice
{Dùng xung điện đánh bắt cá con}
{Khai thác vào mùa sinh sản}
{\True Thả bổ sung giống thuỷ sản bản địa và tuân thủ kích cỡ mắt lưới}
{Phá huỷ thảm cỏ biển ven bờ}
\loigiai{Khai thác đúng quy định kết hợp thả giống tái tạo giúp bảo vệ hệ sinh thái bền vững.}
\end{ex}

\noindent\textbf{Đề xuất quy trình cải tạo ao nuôi của nhóm:}
\ndhdong{4}`,
  },
};

const SACH_CONTENT: Record<SubjectId, NonExamSubjectPayload> = {
  vatli: {
    headerLeft: 'CHUYÊN ĐỀ BỒI DƯỠNG VẬT LÍ 12',
    headerRight: 'NDH tex',
    topLabel: 'TÀI LIỆU DẠY HỌC -- CHƯƠNG TRÌNH GDPT 2018',
    title: 'CHUYÊN ĐỀ VẬT LÍ 12',
    subtitle: 'Nhiệt học, Khí lí tưởng, Từ trường và Vật lí hạt nhân',
    author: 'Tổ Vật lí -- THPT',
    orgYear: 'Lưu hành nội bộ -- 2026',
    body: String.raw`\chapter{Vật lí nhiệt}
\section{Nội năng và Định luật I nhiệt động lực học}

\begin{ndhlythuyet}[Định luật I nhiệt động lực học]
Độ biến thiên nội năng của vật bằng tổng công và nhiệt lượng mà vật nhận được:
\[
  \Delta U = A + Q.
\]
Quy ước dấu: $Q > 0$ (nhận nhiệt), $Q < 0$ (truyền nhiệt); $A > 0$ (nhận công), $A < 0$ (thực hiện công).
\end{ndhlythuyet}

\begin{ndhdang}[Tính nhiệt lượng và cân bằng nhiệt]
Áp dụng $Q = mc\Delta T$ cho quá trình thay đổi nhiệt độ và $Q = \lambda m$, $Q = L m$ cho quá trình chuyển thể.
\end{ndhdang}

\begin{ex}
Một khối khí nhận nhiệt lượng $500\text{ J}$ và thực hiện công $200\text{ J}$ lên môi trường ngoài. Độ biến thiên nội năng $\Delta U$ của khối khí là
\choice
{$700\text{ J}$}
{\True $300\text{ J}$}
{$-300\text{ J}$}
{$-700\text{ J}$}
\loigiai{$\Delta U = A + Q = -200 + 500 = 300\text{ J}$.}
\end{ex}

\chapter{Từ trường và Cảm ứng điện từ}
\section{Lực từ tác dụng lên dây dẫn mang dòng điện}

\begin{ndhdinhli}[Công thức độ lớn lực từ]
Đoạn dây dẫn thẳng dài $\ell$ mang dòng điện $I$ đặt trong từ trường đều $\vec{B}$ hợp với chiều dòng điện góc $\alpha$ chịu lực từ có độ lớn:
\[
  F = B I \ell \sin\alpha.
\]
\end{ndhdinhli}

\begin{ex}
Đoạn dây dẫn dài $0{,}4\text{ m}$ mang dòng điện $5\text{ A}$ đặt trong từ trường đều $B = 0{,}6\text{ T}$, hợp với đường sức từ góc $30^\circ$. Độ lớn lực từ bằng bao nhiêu niutơn?
\shortans[oly]{0,6}
\loigiai{$F = B I \ell \sin 30^\circ = 0{,}6 \cdot 5 \cdot 0{,}4 \cdot 0{,}5 = 0{,}6\text{ N}$.}
\end{ex}`,
  },
  cncn: {
    headerLeft: 'CHUYÊN ĐỀ CÔNG NGHỆ CÔNG NGHIỆP 12',
    headerRight: 'NDH tex',
    topLabel: 'TÀI LIỆU DẠY HỌC -- CÔNG NGHỆ ĐIỆN -- ĐIỆN TỬ',
    title: 'CÔNG NGHỆ CÔNG NGHIỆP 12',
    subtitle: 'Kĩ thuật điện ba pha, Điện tử tương tự, Điện tử số và Vi điều khiển',
    author: 'Tổ Công nghệ -- THPT',
    orgYear: 'Lưu hành nội bộ -- 2026',
    body: String.raw`\chapter{Kĩ thuật điện xoay chiều ba pha}
\section{Hệ thống điện ba pha và cách nối nguồn -- tải}

\begin{ndhlythuyet}[Quan hệ điện áp và dòng điện]
\begin{itemize}
  \item Nối hình sao ($Y$): $I_d = I_p$, $U_d = \sqrt{3}\,U_p$.
  \item Nối hình tam giác ($\Delta$): $U_d = U_p$, $I_d = \sqrt{3}\,I_p$.
\end{itemize}
\end{ndhlythuyet}

\begin{ex}
Trong mạch điện xoay chiều ba pha đối xứng, ba sức điện động lệch pha nhau từng đôi một góc
\choice
{$\dfrac{\pi}{2}$}
{\True $\dfrac{2\pi}{3}$}
{$\pi$}
{$\dfrac{\pi}{3}$}
\loigiai{Ba sức điện động lệch pha nhau $120^\circ$ ($\dfrac{2\pi}{3}\text{ rad}$).}
\end{ex}

\chapter{Điện tử số và Vi điều khiển}
\section{Cổng logic tổ hợp}

\begin{ndhdang}[Lập bảng chân lí và rút gọn biểu thức logic]
Xác định giá trị đầu ra lần lượt qua từng cổng cơ bản (AND, OR, NOT, NAND, NOR) cho tất cả tổ hợp đầu vào.
\end{ndhdang}

\begin{ex}
Đầu ra của cổng AND hai đầu vào $A, B$ nhận mức logic $1$ khi nào?
\choice
{Chỉ cần một đầu vào bằng $1$}
{\True Khi cả hai đầu vào $A$ và $B$ đều bằng $1$}
{Khi cả hai đầu vào bằng $0$}
{Khi hai đầu vào khác nhau}
\loigiai{$Y = A \cdot B = 1 \Leftrightarrow A = 1 \text{ và } B = 1$.}
\end{ex}`,
  },
  cnnn: {
    headerLeft: 'CHUYÊN ĐỀ CÔNG NGHỆ NÔNG NGHIỆP 12',
    headerRight: 'NDH tex',
    topLabel: 'TÀI LIỆU DẠY HỌC -- LÂM NGHIỆP & THUỶ SẢN',
    title: 'CÔNG NGHỆ NÔNG NGHIỆP 12',
    subtitle: 'Lâm nghiệp bền vững và Công nghệ cao trong nuôi trồng thuỷ sản',
    author: 'Tổ Công nghệ -- THPT',
    orgYear: 'Lưu hành nội bộ -- 2026',
    body: String.raw`\chapter{Lâm nghiệp bền vững}
\section{Phân loại rừng và kinh doanh rừng gỗ lớn}

\begin{ndhlythuyet}[Ba loại rừng theo mục đích sử dụng]
Theo Luật Lâm nghiệp, rừng Việt Nam gồm: rừng đặc dụng, rừng phòng hộ và rừng sản xuất. Kinh doanh rừng gỗ lớn theo chứng chỉ FSC giúp nâng cao giá trị kinh tế và bảo vệ sinh thái.
\end{ndhlythuyet}

\begin{ex}
Loại rừng được xây dựng chủ yếu nhằm bảo vệ nguồn nước, chống xói mòn đất và hạn chế thiên tai là
\choice
{Rừng sản xuất}
{\True Rừng phòng hộ}
{Rừng đặc dụng}
{Rừng công viên}
\loigiai{Rừng phòng hộ đầu nguồn và ven biển giữ vai trò điều tiết nước và chắn gió, chắn sóng.}
\end{ex}

\chapter{Công nghệ nuôi trồng thuỷ sản}
\section{Quản lí chất lượng nước và hệ thống RAS}

\begin{ndhdang}[Xử lí biến động môi trường ao nuôi]
Theo dõi thường xuyên nhiệt độ, $\mathrm{pH}$, $\mathrm{DO}$ và khí độc $\mathrm{NH_3}$ để kịp thời điều chỉnh chế độ quạt nước, thay nước và bổ sung vi sinh.
\end{ndhdang}

\begin{ex}
Ưu điểm nổi bật của hệ thống nuôi thuỷ sản tuần hoàn (RAS) là
\choice
{xả thải trực tiếp toàn bộ nước nuôi ra sông}
{\True tái sử dụng phần lớn lượng nước qua hệ thống lọc cơ học -- sinh học}
{chỉ nuôi được với mật độ rất thưa}
{phụ thuộc hoàn toàn vào thời tiết ngoài trời}
\loigiai{RAS tiết kiệm nước, chủ động môi trường và bảo đảm an toàn sinh học.}
\end{ex}`,
  },
};

export function getNonExamSubjectPayload(
  docType: Exclude<DocumentTypeId, 'dethi'>,
  subject: SubjectId
): NonExamSubjectPayload {
  switch (docType) {
    case 'phieucanhan':
      return PHIEU_CA_NHAN_CONTENT[subject];
    case 'decuong':
      return DE_CUONG_CONTENT[subject];
    case 'phieuhoctap':
      return PHIEU_HOC_TAP_CONTENT[subject];
    case 'sach':
      return SACH_CONTENT[subject];
  }
}
