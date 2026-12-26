# Phá Trời · Kiểm tra vòng chơi đầu tiên

Mục tiêu là để người chơi mới tự tìm ra ba điều trong 90 giây đầu. Họ biết khi nào nên gõ, dùng W để làm gì và vì sao hai lượt chơi có thể khác nhau.

## Các quyết định cân bằng

| Phần | Hành vi hiện tại | Lý do |
| --- | --- | --- |
| Chính nhịp | 100 BPM, cửa sổ cơ bản ±85 ms. Gõ chính nhịp ×3,5, chỉ tính một lần mỗi nhịp. | Giữ vạch trắng và dải đồng khớp với thời điểm chấm điểm, kể cả khi có thưởng. |
| Thiên phạt | Báo trước 1,15 giây. Cửa sổ ±140 ms, riêng Trấn Nhạc ±195 ms. Sau 8 giây ngừng gõ, dừng đếm các đợt mới. Đợt đã báo vẫn kết thúc. | Tránh phạt liên tục khi người chơi rời bàn. |
| Phản chấn | ×5, thêm 4 áp lực và phá 25% giáp riêng. Phá hết mở 20 giây ở 120 BPM với hệ số sát thương ×2,5 xuyên giáp. | Thời điểm phản chấn của một máy không quyết định lúc giáp chung của cả phòng bị phá. |
| Nhiệt | 700–920°C tăng sát thương ×1,8 và phá giáp thêm 25%. 1.000°C giảm 40% sát thương trong 3 giây. W hồi sau 4 giây, xả tối đa 260°C, hồi 4% độ bền nếu xả ít nhất 200°C. | Cho người chơi cách phục hồi độ bền ngay cả khi chưa có ấn hồi phục. |
| Mở chiêu | Q, W, E, R ở tổng cấp lò 1, 3, 7, 12. Có một lượt dùng thử W trong hướng dẫn. | Hai nâng cấp đầu giá 10 và 20 Tinh Thạch đã đủ mở W. |
| Khắc Ấn | Mỗi 90 nhịp có gõ được chọn 1 trong 3 ấn. Có 8 loại và tối đa 6 ấn khác nhau. | Mảnh Phong Ấn cũ vẫn trao thưởng theo sát thương. Tách hai mốc để người có trang bị mạnh không bị ngắt liên tục. |

Nhiệt cá nhân, giáp riêng và ấn được tính lại khi đổi hồ sơ, đổi phái, đổi tầng hoặc rời lượt. Tiến độ cũ và dữ liệu thế giới tiếp tục dùng cơ chế lưu hiện có.

## Thử với người chơi mới

1. Cho người chơi tự vào lò. Ghi lại giây đầu tiên họ đánh chính nhịp và lần đầu họ nhận ra cảnh báo Thiên phạt.
2. Quan sát xem họ có phân biệt lò chung phía trên với nhiệt cá nhân phía dưới không. Ghi lại lần đầu dùng W sau khi hết lượt thử.
3. Đo thời gian mở W, E, R qua nâng cấp. Mốc 40 giây, 2 phút và 4 phút trong kế hoạch là mục tiêu cần đo.
4. Sau lần chọn ấn đầu, hỏi người chơi định thay đổi cách gõ thế nào. Nếu họ chỉ nhớ tên ấn, rút gọn mô tả hoặc thêm ví dụ bằng số.
5. Với Live, thử một lượt đổi phái, một đợt thả tim có người chưa chọn phái và một chuỗi quà. Kiểm tra phần tăng thêm ở từng đợt. Chạy thử OBS dài giờ trước khi dùng vào buổi phát thật.

## Thiên Phạt mỗi ngày

Từ trang chủ hoặc giao diện lò, mở Thiên Phạt mỗi ngày. Một lượt có 3 phách đếm vào, 90 nhịp ở 100 BPM và 6 lần phản chấn. Mỗi ngày lúc 0 giờ Việt Nam đổi chuỗi nhịp và bộ ba ấn. Chỉ nhát đầu tiên trong mỗi nhịp được chấm. Chính nhịp cộng 100 điểm, phản chấn cộng 300 điểm, các ấn có thưởng riêng. Thử thách không thay đổi sát thương lò chung, tiền hay kho đồ.

- **Thi xếp hạng** yêu cầu Worker và D1. Máy chủ giữ lượt tốt nhất của từng mã thiết bị trong ngày. Mười vị trí dẫn đầu hiện công khai. Máy chủ chấm lại thời điểm gõ, kiểm tra thời lượng và chỉ nhận mỗi vé một lần. Thời điểm gõ vẫn do trình duyệt báo, chưa có cơ chế xác minh người chơi hay chống tự động hóa để trao giải có giá trị.
- **Tập trên máy** hoạt động khi bảng ngày không kết nối được. Đóng bảng hoặc chuyển sang thẻ trình duyệt khác sẽ hủy lượt đang chơi.
- **Bóng nhịp** lưu thời điểm gõ, ấn và ngày của lượt tốt nhất trên thiết bị. Vạch xanh hiển thị vị trí nhát gõ của lượt đó. Có thể tắt trong sảnh. Khi có kỷ lục mới, bóng được thay từ lượt kế tiếp.
- **Đo độ trễ** tính trung vị từ 8 nhịp, bù tối đa 180 ms mỗi chiều. Bấm Lưu để áp dụng cho cả thử thách và lò chính. Thử lại khi đổi tai nghe hoặc dùng Đặt lại.

### Kiểm tra trước phát hành

Sau khi bấm **Thi xếp hạng** hoặc **Tập trên máy**, gõ Q ở nhịp đầu và phím cách ở nhịp thứ hai mà không nhấp vào vùng gõ. Kiểm tra cả hai nhịp đều có phản hồi. Thử lại sau khi chọn ấn khác và khi đo độ trễ.

Cơ sở D1 mới dùng cloudflare-worker/schema.sql. Cơ sở đã có dữ liệu dùng riêng cloudflare-worker/daily.sql để tạo bảng và chỉ mục. Phiên bản Worker có /api/daily cần đi cùng bản frontend này để bật thi xếp hạng. Luật dùng chung nằm tại shared/daily.ts.

Kiểm tra thêm trên điện thoại có tai nghe Bluetooth, khi qua ngày mới và khi kết nối bị ngắt giữa lượt. Tách kết quả gõ tự động trong kiểm thử khỏi kết quả chơi của người thật.
