export interface Stage1Sample {
  id: string;
  name: string;
  description: string;
  requiresExTest: boolean;
  code: string;
}

export const STAGE1_SAMPLES: Stage1Sample[] = [
  {
    id: 'ex-test-full',
    name: 'Đề ex_test tiếng Việt + TikZ + pgfplots + circuitikz',
    description:
      'Đề kiểm tra Vật lí dùng gói ex_test.sty v3.3.4 (trắc nghiệm, đúng-sai, trả lời ngắn, lời giải, bảng đáp án) kèm hình vẽ TikZ, đồ thị pgfplots và mạch điện circuitikz.',
    requiresExTest: true,
    code: String.raw`\documentclass[12pt,a4paper]{article}
\usepackage{iftex}
\ifPDFTeX
  \usepackage[utf8]{vietnam}
\else
  \usepackage{fontspec}
  \setmainfont{texgyretermes}[
    Extension = .otf,
    UprightFont = *-regular,
    BoldFont = *-bold,
    ItalicFont = *-italic,
    BoldItalicFont = *-bolditalic
  ]
\fi
\usepackage[top=2cm,bottom=2cm,left=2cm,right=2cm]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{fontawesome5}
\usepackage{tikz}
\usepackage{pgfplots}
\pgfplotsset{compat=1.18}
\usepackage[european]{circuitikz}
\usepackage[loigiai]{ex_test}

\begin{document}

\Opensolutionfile{ans}[ans_de_thu]

\begin{center}
  {\large\bfseries ĐỀ KIỂM TRA THỬ NGHIỆM — MÔN VẬT LÍ}\\[4pt]
  \textit{Kiểm thử lõi biên dịch NDH $\tau$ex: tiếng Việt, ex\_test, TikZ, pgfplots, circuitikz và SyncTeX}
\end{center}

\subsection*{Phần I. Câu trắc nghiệm nhiều phương án lựa chọn}

\begin{ex}
Một vật khối lượng $m = 2\text{ kg}$ trượt không ma sát trên mặt phẳng nghiêng góc $\alpha = 30^\circ$ so với phương ngang (như hình vẽ). Lấy $g = 10\text{ m/s}^2$. Độ lớn gia tốc của vật dọc theo mặt phẳng nghiêng là
\begin{center}
\begin{tikzpicture}[scale=1.05, >=stealth]
  \draw[thick] (0,0) -- (5.2,0) -- (5.2,3) -- cycle;
  \draw (0.9,0) arc (0:30:0.9) node[midway, right=3pt] {$\alpha$};
  \begin{scope}[shift={(2.6,1.5)}, rotate=30]
    \draw[fill=blue!8, thick] (-0.55,0) rectangle (0.55,0.65);
    \node at (0,0.32) {$m$};
    \draw[->, thick, blue!70!black] (0,0.32) -- (0,1.65) node[above] {$\vec{N}$};
    \draw[->, thick, red!75!black] (0,0.32) -- (-1.35,0.32) node[above left] {$\vec{P}_x$};
  \end{scope}
  \draw[->, thick, red!75!black] (2.44,1.78) -- (2.44,0.35) node[below] {$\vec{P}$};
\end{tikzpicture}
\end{center}
\choice
  {\True $5\text{ m/s}^2$}
  {$8{,}66\text{ m/s}^2$}
  {$10\text{ m/s}^2$}
  {$2{,}5\text{ m/s}^2$}
\loigiai{
  Gia tốc của vật trượt không ma sát trên mặt phẳng nghiêng là:
  \[
    a = g\sin\alpha = 10 \cdot \sin 30^\circ = 5\text{ m/s}^2.
  \]
}
\end{ex}

\subsection*{Phần II. Câu trắc nghiệm đúng sai}

\begin{ex}
Đồ thị li độ theo thời gian $x(t) = 4\cos(\pi t)$ (cm) của một chất điểm dao động điều hoà được biểu diễn như hình dưới đây.
\begin{center}
\begin{tikzpicture}
\begin{axis}[
  width=10.5cm, height=4.6cm,
  axis lines=middle,
  xlabel={$t\text{ (s)}$},
  ylabel={$x\text{ (cm)}$},
  xmin=0, xmax=2.3,
  ymin=-5, ymax=5,
  xtick={0.5,1,1.5,2},
  ytick={-4,4},
  grid=major,
  grid style={dashed, gray!35},
  samples=120,
  domain=0:2.1
]
  \addplot[thick, blue!75!black] {4*cos(deg(pi*x))};
\end{axis}
\end{tikzpicture}
\end{center}
Xét tính đúng, sai của các nhận định sau:
\choiceTF
  {\True Biên độ dao động của chất điểm là $A = 4\text{ cm}$}
  {\True Chu kì dao động của chất điểm bằng $T = 2\text{ s}$}
  {Tại thời điểm $t = 0{,}5\text{ s}$, vật đang ở vị trí biên dương}
  {Tần số góc của dao động là $\omega = 2\pi\text{ rad/s}$}
\loigiai{
  Từ phương trình $x(t) = 4\cos(\pi t)$ (cm), ta có $A = 4\text{ cm}$, $\omega = \pi\text{ rad/s}$ nên $T = \dfrac{2\pi}{\omega} = 2\text{ s}$.
  Tại $t = 0{,}5\text{ s}$, $x = 4\cos(\pi/2) = 0$ (vị trí cân bằng).
}
\end{ex}

\subsection*{Phần III. Câu trắc nghiệm trả lời ngắn}

\begin{ex}
Cho mạch điện xoay chiều $RLC$ mắc nối tiếp như hình vẽ với $R = 30\ \Omega$, cảm kháng $Z_L = 80\ \Omega$ và dung kháng $Z_C = 40\ \Omega$. Tính tổng trở $Z$ (đơn vị $\Omega$) của đoạn mạch.
\begin{center}
\begin{circuitikz}[scale=0.95]
  \draw (0,0) to[sV, l=$u$] (0,2.2)
        to[R, l=$R$] (2.6,2.2)
        to[L, l=$L$] (5.2,2.2)
        to[C, l=$C$] (7.8,2.2)
        -- (7.8,0)
        to[ammeter] (0,0);
\end{circuitikz}
\end{center}
\shortans{$50$}
\loigiai{
  Tổng trở của đoạn mạch xoay chiều $RLC$ nối tiếp:
  \[
    Z = \sqrt{R^2 + (Z_L - Z_C)^2} = \sqrt{30^2 + (80 - 40)^2} = 50\ \Omega.
  \]
}
\end{ex}

\Closesolutionfile{ans}
\subsection*{Bảng đáp án tự động}
\inputansbox{3}{ans_de_thu}

\end{document}
`,
  },
  {
    id: 'physics-standalone',
    name: 'Vật lí tiếng Việt + TikZ + pgfplots + circuitikz (không cần ex_test)',
    description:
      'Mẫu kiểm thử nhanh tiếng Việt Unicode, TikZ, pgfplots và circuitikz không dùng ex_test.sty.',
    requiresExTest: false,
    code: String.raw`\documentclass[12pt,a4paper]{article}
\usepackage{iftex}
\ifPDFTeX
  \usepackage[utf8]{vietnam}
\else
  \usepackage{fontspec}
  \setmainfont{texgyretermes}[
    Extension = .otf,
    UprightFont = *-regular,
    BoldFont = *-bold,
    ItalicFont = *-italic,
    BoldItalicFont = *-bolditalic
  ]
\fi
\usepackage[top=2cm,bottom=2cm,left=2cm,right=2cm]{geometry}
\usepackage{amsmath,amssymb}
\usepackage{tikz}
\usepackage{pgfplots}
\pgfplotsset{compat=1.18}
\usepackage[european]{circuitikz}

\begin{document}

\begin{center}
  {\large\bfseries PHIẾU HỌC TẬP VẬT LÍ — KIỂM THỬ LÕI BIÊN DỊCH NDH $\tau$ex}\\[4pt]
  \textit{Tiếng Việt Unicode, TikZ, pgfplots, circuitikz và đồng bộ hai chiều SyncTeX}
\end{center}

\section{Động lực học: vật trượt trên mặt phẳng nghiêng}
Một vật khối lượng $m = 2\text{ kg}$ trượt không ma sát trên mặt phẳng nghiêng góc $\alpha = 30^\circ$.
Gia tốc dọc theo mặt phẳng nghiêng là:
\[
  a = g\sin\alpha = 10 \cdot \sin 30^\circ = 5\text{ m/s}^2.
\]
\begin{center}
\begin{tikzpicture}[scale=1.05, >=stealth]
  \draw[thick] (0,0) -- (5.2,0) -- (5.2,3) -- cycle;
  \draw (0.9,0) arc (0:30:0.9) node[midway, right=3pt] {$\alpha$};
  \begin{scope}[shift={(2.6,1.5)}, rotate=30]
    \draw[fill=blue!8, thick] (-0.55,0) rectangle (0.55,0.65);
    \node at (0,0.32) {$m$};
    \draw[->, thick, blue!70!black] (0,0.32) -- (0,1.65) node[above] {$\vec{N}$};
    \draw[->, thick, red!75!black] (0,0.32) -- (-1.35,0.32) node[above left] {$\vec{P}_x$};
  \end{scope}
  \draw[->, thick, red!75!black] (2.44,1.78) -- (2.44,0.35) node[below] {$\vec{P}$};
\end{tikzpicture}
\end{center}

\section{Dao động điều hoà (pgfplots)}
Phương trình li độ $x(t) = 4\cos(\pi t)$ (cm) với chu kì $T = 2\text{ s}$ và tần số góc $\omega = \pi\text{ rad/s}$.
\begin{center}
\begin{tikzpicture}
\begin{axis}[
  width=10.5cm, height=4.6cm,
  axis lines=middle,
  xlabel={$t\text{ (s)}$},
  ylabel={$x\text{ (cm)}$},
  xmin=0, xmax=2.3,
  ymin=-5, ymax=5,
  xtick={0.5,1,1.5,2},
  ytick={-4,4},
  grid=major,
  grid style={dashed, gray!35},
  samples=120,
  domain=0:2.1
]
  \addplot[thick, blue!75!black] {4*cos(deg(pi*x))};
\end{axis}
\end{tikzpicture}
\end{center}

\section{Mạch điện xoay chiều RLC nối tiếp (circuitikz)}
Cho $R = 30\ \Omega$, $Z_L = 80\ \Omega$, $Z_C = 40\ \Omega$. Tổng trở của mạch là:
\[
  Z = \sqrt{R^2 + (Z_L - Z_C)^2} = 50\ \Omega.
\]
\begin{center}
\begin{circuitikz}[scale=0.95]
  \draw (0,0) to[sV, l=$u$] (0,2.2)
        to[R, l=$R$] (2.6,2.2)
        to[L, l=$L$] (5.2,2.2)
        to[C, l=$C$] (7.8,2.2)
        -- (7.8,0)
        to[ammeter] (0,0);
\end{circuitikz}
\end{center}

\end{document}
`,
  },
];
