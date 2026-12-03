# Đồ án đăng ký tín chỉ tích hợp CP-SAT

Đề tài tập trung vào việc mô hình hóa lựa chọn lớp học phần bằng Google OR-Tools CP-SAT: mỗi môn chọn đúng một lớp, không trùng ca học, sau đó tối ưu số ngày đến trường, số ca trống và (nếu sinh viên chọn) buổi học ưu tiên.

## 1. Chạy dự án local

### Backend (Windows / CMD)

```bat
cd backend
python -m venv venv
venv\Scripts\activate
copy .env.example .env
```

`python -m venv venv` chỉ cần chạy lần đầu nếu thư mục `venv` chưa tồn tại. Nếu bạn đã có và đang sử dụng `venv`, chỉ cần kích hoạt môi trường đó. Mở `backend/.env`, điền cấu hình PostgreSQL của máy bạn rồi chạy:

```bat
pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py runserver
```

**Không xóa database, không xóa thư mục `academic/migrations` và không tạo lại migration thủ công.** Với project đã có dữ liệu, dùng các migration được bàn giao. `makemigrations` chỉ cần khi bạn thật sự thay đổi model và đang phát triển schema.

### Frontend (CMD khác)

```bat
cd frontend
copy .env.example .env
npm ci
npm run dev
```

Mở URL mà Vite hiển thị (thường là `http://localhost:5173`). Backend chạy ở `http://127.0.0.1:8000`.

## 2. Tạo dữ liệu demo để kiểm thử CP-SAT

Trong `backend` (sau khi đã kích hoạt `venv`), chạy:

```bat
python manage.py seed_demo_data
```

Lệnh tạo/cập nhật các môn và lớp có mã bắt đầu bằng `DEMO-`, hai hồ sơ sinh viên demo, một cán bộ demo, lịch sử đạt/rớt mẫu, một lớp đã hủy và một lớp cố ý đầy. Lệnh **không xóa dữ liệu hiện có**, không thêm migration và có thể chạy lại để đồng bộ lại các bản ghi demo.

Nếu đang có một học kỳ mở, lớp demo được thêm vào học kỳ đó. Để chọn học kỳ cụ thể:

```bat
python manage.py seed_demo_data --term-id 3
```

Thay `3` bằng ID của một học kỳ đang mở. Nếu chưa có học kỳ nào mở, lệnh tạo học kỳ riêng `DEMO-2026` để thử nghiệm.

Tài khoản demo mới tạo dùng mật khẩu mặc định `Demo2026!`:

| Tài khoản | Vai trò | Mục đích |
|---|---|---|
| `demo_sinhvien` | Sinh viên | Có môn đã đạt và môn đã rớt; kiểm tra học cải thiện/học lại và gợi ý lịch |
| `demo_sinhvien2` | Sinh viên | Có một đăng ký mẫu; kiểm tra TKB hiện tại và lớp đầy |
| `demo_canbo` | Cán bộ đào tạo | Quản lý dữ liệu học vụ và nhập lịch sử mẫu |

Mật khẩu chỉ được đặt mặc định khi tài khoản được tạo mới. Nếu các tài khoản demo đã tồn tại và bạn muốn đặt lại mật khẩu trên môi trường local, có thể chạy:

```bat
python manage.py seed_demo_data --reset-demo-passwords
```

**Chỉ dùng tài khoản và dữ liệu demo trên môi trường phát triển, không triển khai ra môi trường thật.**

Hướng dẫn kịch bản chi tiết nằm trong [`CP_SAT_DEMO_GUIDE.md`](CP_SAT_DEMO_GUIDE.md).

## 3. Mô hình CP-SAT hiện tại

### Ràng buộc cứng

1. Mỗi môn trong danh sách chọn phải được gán đúng một lớp học phần.
2. Không chọn đồng thời hai lớp vào cùng một ô `(thứ, ca)`.
3. API chỉ đưa vào mô hình các lớp thuộc học kỳ đang mở, không bị hủy, còn chỗ và không trùng những ca sinh viên đã đăng ký hoặc đã loại trừ.
4. Backend kiểm tra lịch sử học tập, trạng thái lớp và giới hạn tín chỉ trước khi gọi solver; API đăng ký vẫn kiểm tra lại khi lưu thật.

### Tiêu chí tối ưu

1. Ít ngày phải đến trường nhất.
2. Ít ca trống giữa ca học nhất.
3. Ít lớp ngoài buổi ưu tiên nhất, nếu người dùng chọn buổi sáng hoặc buổi chiều.

Trọng số được tính theo số môn để giữ đúng thứ tự ưu tiên trên. Điểm mục tiêu **chỉ phù hợp để so sánh các phương án của cùng một lần chạy** vì trọng số thay đổi theo số môn đã chọn. Điểm thấp hơn là tốt hơn theo hàm mục tiêu.

Kết quả `OPTIMAL` nghĩa là solver đã chứng minh phương án đầu tiên tối ưu toàn cục. `FEASIBLE` nghĩa là đã tìm thấy phương án hợp lệ nhưng chưa chứng minh được nó là tối ưu toàn cục trong thời gian cho phép. Bộ giải có ngân sách tổng 3 giây cho việc tìm tối đa 3 phương án khác nhau.

## 4. Kiểm thử

Tại `backend`:

```bat
python manage.py check
python manage.py makemigrations --check
python manage.py test scheduler
python manage.py test academic
```

Hoặc chạy gộp:

```bat
python manage.py test academic scheduler
```

Không đưa database đang dùng vào test; Django tạo database kiểm thử riêng. Bộ test hiện bao gồm lựa chọn lớp, xung đột ca, ca trống, số ngày đến trường, nhiều phương án, buổi ưu tiên, API đăng ký và lệnh tạo dữ liệu demo.

## 5. Lưu ý bảo mật và dữ liệu

- Không commit hoặc chia sẻ file `.env`; chỉ commit `.env.example`.
- Không dùng dữ liệu hoặc tài khoản demo như tài khoản thật.
- Backup PostgreSQL trước khi chạy migration thay đổi schema.
- Nếu test lỗi ở database, kiểm tra PostgreSQL, quyền tạo database kiểm thử và biến trong `.env`; không dùng `--fake` để bỏ qua lỗi chưa hiểu nguyên nhân.


## 6. Vòng đời lớp học phần

- **Đóng đăng ký không đồng nghĩa với hủy lớp.** Lớp chưa bị hủy sẽ hiện `Đã đóng đăng ký` khi học kỳ hết hạn/chốt. Khi chốt, tác vụ hiện tại đánh dấu hủy các lớp có sĩ số thấp hơn `si_so_toi_thieu`; các lớp đủ sĩ số được giữ ở trạng thái lịch sử.
- **Không tự động xóa lớp học phần.** Lớp có đăng ký hoặc kết quả được giữ lại để truy vết. API cũng chặn xóa nếu có `DangKy` hoặc `LichSuHocTap` tham chiếu đến lớp.
- **Không chuyển bản ghi lớp cũ sang học kỳ mới.** Việc thay `hoc_ky` trên cùng ID sẽ làm thay đổi ý nghĩa lịch sử. Cán bộ dùng `Sao chép` để tạo lớp mới với mã lớp mới; chỉ thông tin tổ chức lớp (môn, lịch, giảng viên, phòng, sĩ số) được sao chép, không sao chép lượt đăng ký hay điểm.
- Các lớp thuộc học kỳ đã chốt không cho sửa. Có thể dùng bộ lọc học kỳ để thu gọn bảng quản trị. Nếu một lớp chưa có đăng ký/lịch sử và thật sự là dữ liệu rác, cán bộ có thể xóa thủ công; không có tác vụ xóa tự động.
- Môn tiên quyết đã được bỏ khỏi giao diện và luồng nghiệp vụ vì không thuộc trọng tâm đồ án. Migration `0012_remove_mon_tien_quyet` xóa bảng quan hệ này; migration lịch sử `0011` vẫn được giữ nguyên để tương thích với các database đã áp dụng.



test_gv_001 -> 015 mk: TestGV2026!
test_sv_001 -> 015 mk: TestSV2026! TestCB2026!