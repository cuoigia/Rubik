# Tập xoay Rubik

Web app tập giải khối Rubik 3x3 với khối 3D xoay được bằng tay. Mở `index.html` là chạy, không cần build hay có mạng.

## Các flow

| Flow | Số nước trung bình | Phải nhớ |
| --- | --- | --- |
| Làm quen | – | Cấu tạo khối và ký hiệu |
| Từng tầng | khoảng 146 | 7 bước, vài công thức ngắn |
| CFOP cơ bản | khoảng 69 | F2L trực giác và 16 công thức |
| CFOP trung cấp | khoảng 56 | 41 F2L, 57 OLL, 21 PLL |
| CFOP nâng cao | khoảng 51 | chèn vào ô sau, giữ chữ thập khi chèn cặp cuối, 40 COLL |
| Roux cơ bản | khoảng 57 | hai khối tự nghĩ, 7 + 2 công thức góc, 9 hình định hướng cạnh |
| Roux trung cấp | khoảng 46 | 42 CMLL |
| Roux nâng cao | khoảng 43 | EOLR, đáy trắng hoặc vàng, khối lệch màu |

CFOP và Roux mỗi bên một mục trên menu, bên trong có ba mức. Roux là nhánh riêng, học tiếp được ngay từ Từng tầng.

Số nước đo từ bộ giải trong app trên 300 khối xáo ngẫu nhiên (`npm test`), không tính xoay cả khối.

## Tính năng

- **Lộ trình**: xem mẫu, tự xoay theo từng nước, che công thức, luyện thế ngẫu nhiên.
- **Mục đích của công thức**: viên mục tiêu có khung, ô đích có khung nét đứt, đường cong nối hai nơi, kèm một câu nói rõ việc cần làm. Tính tự động từ thế đầu và thế cuối.
- **Cụm tay**: cụm đã học (Vẫy, Búa, Cá...) được khoanh và ghi tên trong mọi công thức; bước 0 của mỗi mức dạy hết cụm mà mức đó dùng, xem mẫu ngắt nhịp theo cụm.
- **Giải khối**: dẫn giải một khối xáo theo từng chặng, so sánh bảy cách giải trên cùng một khối.
- **Tay và ngón**: ô chọn dưới khối trong Lộ trình, hiện hai bàn tay 3D và ngón dùng cho từng nước. Thế cầm được tính sao cho ít phải đổi tay nhất, ô chạm theo [bảng chuẩn](docs/finger-tricks.md).
- **Bấm giờ**: cho khối 3D hoặc khối thật, có trung bình 5 và 12 lượt. Dữ liệu lưu trong trình duyệt.

Chuột trái kéo trên khối để xoay lớp, chuột phải kéo để đổi góc nhìn, chuột giữa để về góc chuẩn. Trên màn hình cảm ứng, kéo ngoài khối để đổi góc nhìn. Bàn phím: `R L U D F B M E S X Y Z`, giữ `Shift` để xoay ngược, `←` `→` để lùi hoặc tiến.

## Mã nguồn

- `js/cube.js`: mô hình 54 ô dán, đọc công thức
- `js/chunks.js`: nhận ra cụm tay trong công thức
- `js/algs.js`: bảng OLL và PLL
- `js/solver.js`: bộ giải theo từng flow, sinh 41 ca F2L
- `js/i18n.js`, `js/lang/*.js`: 10 ngôn ngữ (vi, en, zh, hi, es, pt, fr, pl, ja, id). Tiếng Việt viết ngay trong mã, mỗi file `js/lang/<mã>.js` là bảng {câu gốc: bản dịch}. Thêm ngôn ngữ: thêm mã vào `R.LANGS` và một file bảng dịch. Sửa câu gốc thì sửa khoá trong các bảng; `npm test` báo câu nào còn thiếu
- `js/lessons.js`: nội dung bài học
- `js/hands.js`: chọn ngón cho từng nước, bàn tay 3D
- `js/intent.js`: suy ra viên mục tiêu, ô đích và các cụm của công thức
- `js/own.js`: đọc màu khối thật đã tô, tìm chỗ sai, nói nước xoay bằng lời
- `js/view3d.js`: khối 3D và hình nhỏ
- `js/app.js`: giao diện
- `vendor/`: Three.js r128 (MIT), lưới bàn tay của WebXR Input Profiles (MIT) và font Be Vietnam Pro (OFL)

`npm test` kiểm tra mọi công thức và bộ giải. `npm run e2e` kiểm tra giao diện trong trình duyệt (cần Playwright).
