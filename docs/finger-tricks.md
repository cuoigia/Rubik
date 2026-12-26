# Chuẩn ngón và điểm chạm

Không có chuẩn chính thức cho finger trick: [Ruwix](https://ruwix.com/the-rubiks-cube/notation/advanced/) nói rõ chưa có ký hiệu được công nhận, [Speedsolving Wiki](https://www.speedsolving.com/wiki/index.php/Finger_tricks) khuyên mỗi người tìm cách hợp tay mình. Bảng này lấy phần các hướng dẫn công khai thống nhất với nhau, chỗ thiếu thì suy ra và ghi rõ.

Các trang nguồn được đọc qua trích dẫn của công cụ tìm kiếm, chưa mở toàn văn.

## Thế cầm

Trỏ, giữa, áp út đặt trên ba ô mặt sau của lớp ngoài (tay phải: UBR, BR, DBR; tay trái: UBL, BL, DBL). Ngón út đỡ dưới đáy, ngón cái ở mặt trước. Nguồn: [Cubelelo](https://www.cubelelo.com/blogs/cubing/finger-tricks-for-faster-solves-pro-techniques-to-learn), [SpeedCubeShop](https://speedcubeshop.com/a/blog/sub-1-minute-on-3x3), [ZeroPlay](https://zeroplay.io/docs/rubik/tutorials/finger-tricks).

## Từng nước

"Ô" ghi theo viên/mặt: UBR/B là ô mặt sau của góc sau-trên-phải.

| Nước | Tay, ngón | Ô chạm | Hướng | Căn cứ |
| --- | --- | --- | --- | --- |
| U | phải, trỏ | UBR/B | kéo sang phải | Nguồn: ngón và góc (ZeroPlay, SpeedCubeShop, learn-cube) |
| U' | trái, trỏ | UBL/B | kéo sang trái | Nguồn: như U |
| U2 | trỏ rồi giữa | như U hoặc U' | búng liền hai cái | Nguồn: ngón (Speedsolving) |
| D | trái, áp út | DBL/B | kéo sang trái | Nguồn: ngón (SpeedCubeShop). Suy ra: ô |
| D' | phải, áp út | DBR/B | kéo sang phải | Nguồn: ngón (SpeedCubeShop, Cubelelo). Suy ra: ô |
| D2 | áp út rồi út | như D hoặc D' | búng liền hai cái | Suy ra; có người dùng út trước |
| F | phải, trỏ | UFR/U | ấn xuống | Nguồn: ngón và ô (SpeedCubeShop) |
| F' | trái, trỏ | UFL/U | ấn xuống | Nguồn: đối xứng của F (SpeedCubeShop). Cách khác: ngón cái phải đẩy (Cubelelo) |
| F2 | trỏ rồi giữa | như F | búng liền hai cái | Nguồn: ngón (SpeedCubeShop) |
| M' | tay không làm U, áp út | DB/B | đẩy xuống, về phía mình | Nguồn: ngón và cạnh ([GAN](https://www.gancube.com/pages/tutorial), SpeedCubeShop) |
| M2 | áp út rồi giữa | DB/B | búng liền hai cái | Nguồn: ngón (Speedsolving). Vài ca dùng trỏ rồi giữa ở UB/U để đỡ đổi thế cầm: suy ra |
| M | trỏ | UB/U | kéo về phía mình | Nguồn: ngón (một thành viên Speedsolving). Suy ra: ô |
| B, B' | trái / phải, trỏ | UBL/U, UBR/U | ấn xuống | Suy ra từ F. Ruwix: B không có cách thuận, nên xoay khối |
| S, E | trỏ / giữa | UR, UL / BL, BR | theo F / theo D | Suy ra; Lộ trình không dùng |
| r, l, f, u, d | như R, L, F, U, D | | | Suy ra |
| R, L | cổ tay | | ngón cái lên hoặc xuống | Nguồn: SpeedCubeShop |

Khi tay phải đang xoay cổ tay ở thế khác, U có thể do trỏ trái đẩy ở UFL/L (và U' do trỏ phải đẩy ở UFR/R) để khỏi đổi thế cầm. Speedsolving Wiki có phân biệt kéo và đẩy; ô chạm là suy ra.

U và M liền nhau dùng hai tay khác nhau ([Speedsolving](https://speedsolving.com/forum/threads/how-i-perform-m-moves.40427)).

Dữ liệu nằm ở bảng `TRICKS` trong `js/hands.js`. `test/hands.test.js` kiểm tra ô chạm thuộc lớp đang xoay và hướng kéo trùng hướng ô di chuyển.
