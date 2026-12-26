# NDH τex

Trình soạn thảo LaTeX trực tuyến chạy hoàn toàn trên trình duyệt (PWA) dành cho giáo viên Việt Nam (Vật lí, Công nghệ công nghiệp, Công nghệ nông nghiệp). Không cần cài đặt TeX Live, không có máy chủ phụ trợ, không dùng AI.

## 1. Chạy cục bộ

Yêu cầu Node.js >= 20.

```bash
npm install
cp .env.example .env
npm run dev
```

Ứng dụng chạy tại `http://localhost:3000`.

### Khai báo biến môi trường (`.env`)

| Biến môi trường | Bắt buộc | Mô tả |
| --- | --- | --- |
| `VITE_TEX_ASSETS_URL` | Khuyến nghị | URL gốc tới thư mục `busytex` trên CDN GitHub Pages của bạn (không có dấu `/` ở cuối), ví dụ `https://<tai-khoan>.github.io/<repo-cdn>/busytex`. Nếu để trống khi thử nghiệm cục bộ, ứng dụng dùng CDN dự phòng chính thức của TeXlyre. |
| `VITE_TEX_REMOTE_URL` | Tuỳ chọn | URL máy chủ TeX Live dùng để tải lẻ các gói không có sẵn trong bộ `basic` / `recommended` / `extra`. |
| `VITE_SITE_URL` | Khi deploy | URL công khai của trang web (ví dụ `https://ndh-tex.ten-mien.workers.dev`) để tạo đường dẫn tuyệt đối cho thẻ Open Graph và Twitter (`ndh-tex.webp`). |

### Nạp gói `ex_test.sty` và ảnh thương hiệu

- **Gói `ex_test.sty`**: chép tệp `ex_test.sty` vào thư mục `public/texmf/ex_test.sty`. Nếu cần thêm các tệp `.sty`/`.cls` khác ngoài TeX Live, chép vào `public/texmf/` và thêm tên tệp vào danh sách `"files"` trong `public/texmf/manifest.json`. Ứng dụng sẽ tự động nạp chúng vào hệ tệp ảo khi biên dịch.
- **Ảnh logo & chia sẻ**: đặt tại `public/icon-ndh-tex.webp` (logo trên thanh đầu trang và favicon) và `public/ndh-tex.webp` (ảnh xem trước Open Graph / Twitter).

## 2. Dựng CDN BusyTeX trên GitHub Pages

Cloudflare Workers giới hạn 25 MiB mỗi tệp tĩnh, trong khi lõi `busytex.wasm` (~31 MiB) và các gói dữ liệu TeX Live (`texlive-basic.data` ~89 MiB, `texlive-recommended.data` ~192 MiB, `texlive-extra.data` ~326 MiB) vượt quá giới hạn này. Vì vậy các tệp nhị phân của TeX **không** nằm trong `public/` hay `dist/`, mà được phát hành qua một repo GitHub Pages riêng.

1. Tạo một repository GitHub công khai mới (ví dụ `ndh-tex-assets`).
2. Sao chép tệp `tex-assets/deploy.yml` từ repo này sang `.github/workflows/deploy.yml` ở repo mới.
3. Không commit bất kì tệp `.wasm` hay `.data` nào vào Git.
4. Trong repo mới, vào **Settings → Pages → Build and deployment**, chọn **Source: GitHub Actions**.
5. Vào tab **Actions**, chạy workflow **Triển khai CDN BusyTeX lên GitHub Pages** (hoặc đẩy commit lên nhánh `main`).
6. Workflow sẽ chạy đúng phiên bản `texlyre-busytex@1.4.1` (`npx texlyre-busytex@1.4.1 download-assets ./site`) và xuất bản lên GitHub Pages.
7. Sau khi deploy xong, gán `VITE_TEX_ASSETS_URL="https://<tai-khoan>.github.io/<repo-cdn>/busytex"`.

## 3. Deploy lên Cloudflare Workers (Static Assets)

Dự án dùng **Cloudflare Workers static assets** thông qua tệp `wrangler.jsonc` và Worker script tại `worker/index.ts` (không sử dụng R2, không tạo `_headers` hay `_redirects`).

```bash
# 1. Thiết lập biến môi trường trước khi build (hoặc đặt trong .env.production)
export VITE_TEX_ASSETS_URL="https://<tai-khoan>.github.io/<repo-cdn>/busytex"
export VITE_SITE_URL="https://ndh-tex.<sub-domain>.workers.dev"

# 2. Đóng gói bản sản xuất vào thư mục dist/
npm run build

# 3. Triển khai lên Cloudflare Workers
npx wrangler deploy
```

## 4. Kiến trúc lõi biên dịch (Giai đoạn 1)

- `src/compiler/types.ts`: giao diện chuẩn `LatexCompiler`, sẵn sàng mở rộng cho các bộ máy khác (như Typst) trong tương lai.
- `public/workers/busytex-bridge.worker.js`: Web Worker trung gian chạy cùng origin để nạp `busytex_biber.js` và `busytex_pipeline.js` từ CDN khác origin, lưu cache bền bằng Cache Storage riêng (`ndh-tex-engine-cache-v1`, tách biệt với cache mã ứng dụng PWA) và báo tiến trình tải theo dung lượng thực.
- `src/compiler/busytexCompiler.ts`: cài đặt `BusyTexCompiler` hỗ trợ `pdfLaTeX` và `XeLaTeX`, chỉ nạp trước gói `texlive-basic` ở lần đầu, tự tải `texlive-recommended` / `texlive-extra` khi tài liệu yêu cầu, hỗ trợ huỷ lượt biên dịch cũ và thử lại khi CDN lỗi.
- `src/compiler/synctexParser.ts`: giải nén `.synctex.gz` bằng `DecompressionStream` và tra cứu hai chiều (mã → PDF và nhấp đúp PDF → mã).
- `src/compiler/texmfLoader.ts`: tự động nạp `public/texmf/ex_test.sty` vào hệ tệp ảo.

## 5. Giấy phép

- Ứng dụng tích hợp bộ máy biên dịch [`texlyre-busytex`](https://github.com/TeXlyre/texlyre-busytex) (v1.4.1), được phát hành theo giấy phép **GNU Affero General Public License v3.0 (AGPL-3.0-or-later)** — kế thừa từ [BusyTeX](https://github.com/busytex/busytex) (MIT) và TeX Live 2026.
- Toàn văn giấy phép AGPL-3.0: <https://www.gnu.org/licenses/agpl-3.0.html>.
- Trình hiển thị PDF sử dụng [PDF.js](https://github.com/mozilla/pdf.js) (Apache-2.0).
- Liên kết mã nguồn và thông tin giấy phép cũng được đặt trong hộp thoại **Giới thiệu** ngay trên giao diện ứng dụng.
