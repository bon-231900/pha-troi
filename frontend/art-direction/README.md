# Phá Trời · Chất liệu cho Wave 2 và 3

Bộ 53 hình dùng ba cách thể hiện. Tất cả được tạo riêng bằng ImageGen tích hợp. [Bộ câu lệnh và thông số xuất ảnh](wave-2-3.json) ghi tên tệp tương đối so với thư mục `assets/art/` trong `frontend/public/` và `webgame/`.

## A · Sơn mài

16 kỹ năng và 5 ký hiệu thuộc tính dùng vàng nhạt trên nền sơn đen. Nhìn từ xa cần nhận ra hình dáng trước khi thấy hạt vàng. Kiểm tra ở 32 px khi kỹ năng đã mở và khi bị khóa. Mẫu vật liệu là [Lôi Chùy](../public/assets/art/ui/skills/skill_thunder_q.webp).

Gợi ý về cách thay đổi độ mịn và mật độ hạt vàng đến từ chiếc hộp sơn trang trí sóng và cua ở The Met. [Box with Crabs and Waves](https://www.metmuseum.org/art/collection/search/40355).

## B · Sắt đen và đường khảm

12 trang bị, 5 phù thạch và 5 đạo cụ dùng ánh sáng xiên để làm rõ cạnh kim loại, da và đá. Từ bậc B hoặc Epic trở lên, vật phẩm có họa tiết khảm chi tiết hơn. Mẫu vật liệu là [búa thường](../public/assets/art/items/item_hammer.webp).

Đồ sắt phối vàng bạc trên tấm chắn kiếm gợi ý cách tiết chế kim loại sáng. [Sword Guard, The Met](https://www.metmuseum.org/art/collection/search/33404). Các dải họa tiết hình học trên mặt trống Ngọc Lũ gợi ý cách bố trí những đường trang trí hẹp. [Bảo tàng Lịch sử Quốc gia](https://baotanglichsu.vn/VI/Articles/1001/28538/bao-vat-quoc-gia-viet-nam-trong-djong-ngoc-lu.html).

## C · Nét mực

Sáu lớp vòm trời, ngôi đền, khán đài, cột đá và mặt trăng dùng nét mực khô, bạc nhạt và khoảng trống. [Mẫu nét cọ](brush-reference.webp) chỉ dùng làm tham chiếu. Nét cọ phóng ra từ điểm nứt khi lớp phong ấn yếu dần.

Các lớp cảnh xuất ở 1920 × 1080. Để giữ nguyên alpha sau khi căn kích thước và đạt giới hạn 220 KB, sáu lớp vòm đặt hình 1280 × 720 giữa nền trong suốt. Canvas 2D và Three.js cùng đọc vùng giữa. Hình đền rộng 1408 px tính cả khoảng trống trong tranh, căn giữa khung. Tệp biểu tượng và đạo cụ đều là 256 × 256. Từng ảnh có nền trong suốt được kiểm tra trên nền tối và sáng.
