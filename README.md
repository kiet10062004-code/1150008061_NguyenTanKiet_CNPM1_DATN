# Hệ thống đăng ký môn học tích hợp tối ưu thời khóa biểu bằng CP-SAT

## 1. Giới thiệu đề tài

Đề tài xây dựng hệ thống đăng ký môn học trực tuyến tại trường đại học, hỗ trợ sinh viên thực hiện nghiệp vụ đăng ký tín chỉ và hỗ trợ cán bộ đào tạo quản lý dữ liệu học vụ.

Chức năng chính của hệ thống là đăng ký và quản lý lớp học phần. Sinh viên có thể xem danh sách môn học, lớp học phần, lựa chọn lớp muốn đăng ký, hủy đăng ký và theo dõi kết quả đăng ký.

Trong quá trình đăng ký, hệ thống kiểm tra các điều kiện nghiệp vụ như:
- Thời gian mở đăng ký của học kỳ.
- Điều kiện môn học tiên quyết.
- Trùng lịch học.
- Sĩ số tối đa của lớp.
- Giới hạn tín chỉ tối đa trong học kỳ.
- Trạng thái học tập của sinh viên (học mới, học lại, học cải thiện).

Bên cạnh nghiệp vụ đăng ký tín chỉ chính, hệ thống tích hợp Google OR-Tools CP-SAT để hỗ trợ tìm kiếm và đề xuất các phương án thời khóa biểu phù hợp với nhu cầu của sinh viên.

## 2. Công nghệ sử dụng

### Backend
- Python.
- Django 5.0.6.
- Django REST Framework 3.15.1.
- SimpleJWT: xác thực người dùng bằng JWT.
- Google OR-Tools: giải bài toán tối ưu thời khóa biểu bằng CP-SAT.
- PostgreSQL: cơ sở dữ liệu.
- Django ORM: tương tác với cơ sở dữ liệu.

### Frontend
- ReactJS.
- Vite.
- React Router.
- Axios: kết nối và gửi yêu cầu đến Backend API.

### Triển khai
- Backend: Render.
- Frontend: Vercel.
- Database: Neon PostgreSQL.

## 3. Các chức năng chính

### 3.1. Sinh viên
- Đăng nhập, đăng xuất và xem thông tin cá nhân.
- Xem danh sách môn học và lớp học phần.
- Xem thông tin giảng viên, phòng học, lịch học và sĩ số lớp.
- Đăng ký và hủy đăng ký lớp học phần.
- Kiểm tra điều kiện đăng ký trước khi ghi nhận.
- Theo dõi danh sách lớp đã đăng ký và kết quả đăng ký.
- Xem lịch sử học tập, điểm và trạng thái đạt/rớt.
- Phân biệt đăng ký học mới, học lại và học cải thiện.
- Xem thời khóa biểu.
- Tạo, lưu và quản lý các phương án thời khóa biểu được đề xuất bằng CP-SAT.

### 3.2. Giảng viên
- Đăng nhập và xem thông tin cá nhân.
- Xem lịch giảng dạy.
- Xem các lớp học phần được phân công.
- Xem danh sách sinh viên trong lớp.
- Nhập và cập nhật điểm cho sinh viên.

### 3.3. Cán bộ đào tạo
- Quản lý học kỳ và thời gian đăng ký.
- Quản lý môn học và số tín chỉ.
- Quản lý quan hệ môn học tiên quyết.
- Quản lý lớp học phần.
- Quản lý phòng học.
- Quản lý thông tin sinh viên và giảng viên.
- Theo dõi, tra cứu và quản lý kết quả đăng ký.
- Quản lý lịch sử học tập của sinh viên.
- Thống kê tình hình đăng ký và sĩ số lớp học phần.
- Sao chép lớp học phần sang học kỳ mới.

### 3.4. Quản trị viên
- Quản lý tài khoản người dùng.
- Quản lý hồ sơ sinh viên, giảng viên và cán bộ đào tạo.
- Quản lý quyền truy cập hệ thống theo vai trò.

## 4. Các điều kiện kiểm tra khi đăng ký tín chỉ

Backend thực hiện kiểm tra các điều kiện trước khi ghi nhận đăng ký:

1. Học kỳ đang trong thời gian cho phép đăng ký.
2. Sinh viên không đăng ký trùng một lớp học phần.
3. Sinh viên không đăng ký nhiều lớp khác nhau của cùng một môn trong cùng học kỳ.
4. Sinh viên phải hoàn thành các môn học tiên quyết được quy định cho môn muốn đăng ký.
5. Lớp học phần chưa bị hủy và chưa đạt sĩ số tối đa.
6. Không đăng ký hai lớp có lịch học trùng thứ và ca.
7. Không vượt quá giới hạn tín chỉ tối đa của học kỳ.
8. Kiểm tra lịch sử học tập để xác định loại đăng ký: học mới, học lại hoặc học cải thiện.
9. Không cho phép đăng ký lại môn đang chờ cập nhật kết quả học tập trong trường hợp chưa có kết quả đạt hoặc rớt trước đó.

### Kiểm tra môn học tiên quyết

Hệ thống sử dụng model `MonTienQuyet` để lưu quan hệ giữa môn học cần đăng ký và môn học tiên quyết.

Ví dụ: Môn A yêu cầu sinh viên phải hoàn thành môn B trước khi được đăng ký.

Khi sinh viên đăng ký môn A, Backend kiểm tra lịch sử học tập. Nếu sinh viên chưa đạt môn B, hệ thống từ chối đăng ký và thông báo môn tiên quyết còn thiếu.

Cán bộ đào tạo có thể quản lý các quan hệ môn tiên quyết thông qua chức năng quản lý học vụ.

### Xử lý đăng ký đồng thời

Hệ thống sử dụng `transaction.atomic()` kết hợp với `select_for_update()` để khóa các bản ghi sinh viên và lớp học phần trong quá trình xử lý đăng ký.

Cơ chế này hỗ trợ xử lý trường hợp nhiều sinh viên cùng đăng ký một lớp, đặc biệt khi lớp chỉ còn một chỗ.

Đối với đăng ký nhiều lớp cùng lúc, hệ thống kiểm tra từng lớp trong một giao dịch. Nếu có lớp không hợp lệ, toàn bộ giao dịch bị hủy và không ghi nhận những lớp đã xử lý trước đó.

**Lưu ý:** Hệ thống đang kiểm tra giới hạn tín chỉ tối đa của học kỳ, không triển khai điều kiện tín chỉ tối thiểu.

## 5. Tối ưu thời khóa biểu bằng Google OR-Tools CP-SAT

CP-SAT là bộ giải kết hợp giữa phương pháp lập trình ràng buộc (Constraint Programming) và kỹ thuật giải bài toán thỏa mãn logic (SAT).

Trong đề tài, CP-SAT là chức năng hỗ trợ tìm kiếm và đề xuất tổ hợp lớp học phần phù hợp với sinh viên, không thay thế nghiệp vụ đăng ký tín chỉ chính.

### 5.1. Cách hoạt động

1. Sinh viên lựa chọn danh sách môn học cần đăng ký.
2. Sinh viên có thể thiết lập khung giờ không mong muốn theo thứ và ca học.
3. Sinh viên có thể chọn buổi học ưu tiên là sáng, chiều hoặc không ưu tiên.
4. Backend kiểm tra dữ liệu đầu vào, trạng thái học tập, học kỳ, sĩ số, giới hạn tín chỉ và các lớp đã đăng ký.
5. Các lớp học phần phù hợp được đưa vào mô hình CP-SAT.
6. Bộ giải tìm kiếm các tổ hợp lớp học phần thỏa mãn những điều kiện đã thiết lập.
7. Hệ thống trả về các phương án để sinh viên so sánh và lựa chọn.

### 5.2. Ràng buộc cứng

1. Mỗi môn học trong danh sách lựa chọn phải được gán đúng một lớp học phần.
2. Không chọn đồng thời hai lớp có cùng thứ và ca học.
3. Chỉ xét các lớp thuộc học kỳ đang mở đăng ký, chưa bị hủy và còn chỗ.
4. Các lớp đã đăng ký trước đó được giữ nguyên và không được trùng với lịch của phương án mới.
5. Loại bỏ những khung giờ sinh viên đã đánh dấu không mong muốn.
6. Không xét những lớp ngoài phạm vi Thứ 2 đến Thứ 6 của mô hình hiện tại.
7. Kiểm tra giới hạn tín chỉ tối đa và trạng thái học tập trước khi gọi bộ giải.

Điều kiện môn tiên quyết được kiểm tra tại API đăng ký thực tế trước khi xác nhận đăng ký. Đây là bước kiểm tra nghiệp vụ độc lập, không phải một ràng buộc được đưa trực tiếp vào mô hình CP-SAT hiện tại.

### 5.3. Tiêu chí tối ưu

Thuật toán sử dụng hàm mục tiêu có trọng số để tối ưu theo thứ tự ưu tiên:

1. **Giảm số ngày đến trường:** Ưu tiên phương án có số ngày học ít hơn.
2. **Giảm số ca trống:** Hạn chế các khoảng thời gian trống nằm giữa các ca học trong cùng một ngày.
3. **Ưu tiên buổi học:** Giảm số lớp nằm ngoài buổi học ưu tiên nếu sinh viên chọn buổi sáng hoặc buổi chiều.

Các trọng số được tính dựa trên số môn học để đảm bảo tiêu chí có mức ưu tiên cao hơn luôn được ưu tiên so với các tiêu chí phía sau.

Điểm mục tiêu dùng để so sánh các phương án trong cùng một lần chạy. Điểm thấp hơn thể hiện phương án tốt hơn theo hàm mục tiêu đã thiết lập.

### 5.4. Trạng thái kết quả

- `OPTIMAL`: Bộ giải tìm được phương án và chứng minh phương án đầu tiên là tối ưu toàn cục.
- `FEASIBLE`: Tìm được phương án hợp lệ nhưng chưa chứng minh được tính tối ưu toàn cục trong thời gian cho phép.
- `INFEASIBLE`: Không tồn tại phương án thỏa mãn các ràng buộc cứng.
- `UNKNOWN`: Chưa tìm được phương án hoặc kết luận trong giới hạn thời gian cho phép.
- `INVALID_INPUT`: Dữ liệu đầu vào không hợp lệ.

Bộ giải sử dụng ngân sách thời gian tổng 3 giây cho mỗi lần gọi. API hiện gọi hàm solver với số phương án mặc định là 3.

### 5.5. Lưu và xác nhận phương án

Sinh viên có thể xem các phương án được đề xuất, lưu phương án thời khóa biểu và quản lý các phương án đã lưu.

Khi sinh viên lựa chọn và xác nhận đăng ký lớp học phần, Backend kiểm tra lại các điều kiện nghiệp vụ trước khi ghi nhận vào cơ sở dữ liệu.

CP-SAT chỉ hỗ trợ tìm kiếm phương án phù hợp. Việc đăng ký thực tế vẫn phải thông qua chức năng đăng ký tín chỉ của hệ thống.

## 6. Cơ sở dữ liệu

Hệ thống sử dụng PostgreSQL kết hợp Django ORM.

Các nhóm dữ liệu chính:

- `HocKy`: Học kỳ.
- `MonHoc`: Môn học.
- `MonTienQuyet`: Quan hệ giữa môn học và môn tiên quyết.
- `LopHocPhan`: Lớp học phần.
- `PhongHoc`: Phòng học.
- `SinhVien`: Thông tin sinh viên.
- `GiangVien`: Thông tin giảng viên.
- `CanBoDaoTao`: Thông tin cán bộ đào tạo.
- `DangKy`: Dữ liệu đăng ký học phần và điểm tổng kết.
- `LichSuHocTap`: Lịch sử học tập của sinh viên.
- `PhuongAnThoiKhoaBieu`: Các phương án thời khóa biểu được lưu.

Một số ràng buộc dữ liệu quan trọng:

- Một sinh viên không thể có hai bản ghi đăng ký cùng một lớp học phần.
- Một lớp học phần đang hoạt động không được trùng phòng hoặc giảng viên trong cùng học kỳ, thứ và ca.
- Không xóa những lớp học phần đang được dữ liệu đăng ký hoặc lịch sử học tập tham chiếu.

Các phương án thời khóa biểu được lưu bằng trường `JSONField` của Django trên PostgreSQL.

## 7. Chạy dự án local

### 7.1. Backend (Windows / CMD)

```bat
cd backend
python -m venv venv
venv\Scripts\activate
copy .env.example .env
```

`python -m venv venv` chỉ cần chạy lần đầu nếu thư mục `venv` chưa tồn tại. Nếu đã có môi trường ảo thì chỉ cần kích hoạt lại.

Mở `backend/.env` và cấu hình thông tin kết nối PostgreSQL của máy tính.

Cài đặt thư viện và chạy Backend:

```bat
pip install -r requirements.txt
python manage.py check
python manage.py migrate
python manage.py runserver
```

Backend chạy tại:

`http://127.0.0.1:8000`

**Lưu ý:**
- Không xóa database đang sử dụng.
- Không xóa thư mục `academic/migrations`.
- Không tạo lại migration thủ công.
- Với project đã có dữ liệu, sử dụng các migration được bàn giao.
- Chỉ sử dụng `makemigrations` khi thật sự thay đổi model trong quá trình phát triển.

### 7.2. Frontend (CMD khác)

```bat
cd frontend
copy .env.example .env
npm ci
npm run dev
```

Mở URL mà Vite hiển thị, thông thường là:

`http://localhost:5173`

## 8. Tạo dữ liệu demo để kiểm thử

Trong thư mục `backend`, sau khi đã kích hoạt môi trường ảo, chạy:

```bat
python manage.py seed_demo_data
```

Lệnh tạo hoặc cập nhật các dữ liệu có mã bắt đầu bằng `DEMO-`, bao gồm:

- Các môn học và lớp học phần phục vụ kiểm thử.
- Hồ sơ sinh viên demo.
- Hồ sơ cán bộ đào tạo demo.
- Hồ sơ giảng viên và phòng học gắn với lớp demo.
- Lịch sử học tập mẫu có môn đã đạt và môn chưa đạt.
- Một lớp đã bị hủy.
- Một lớp được cố ý tạo đầy để kiểm tra điều kiện sĩ số.
- Một đăng ký mẫu để kiểm tra lớp đã đầy.

Lệnh không xóa dữ liệu hiện có, không tạo migration và có thể chạy lại để đồng bộ các bản ghi demo.

Lệnh tạo ba tài khoản demo:

| Tài khoản | Vai trò | Mục đích |
|---|---|---|
| `demo_sinhvien` | Sinh viên | Có môn đã đạt và chưa đạt để kiểm tra học lại, học cải thiện và đề xuất thời khóa biểu. |
| `demo_sinhvien2` | Sinh viên | Có một đăng ký mẫu để kiểm tra thời khóa biểu hiện tại và lớp đầy. |
| `demo_canbo` | Cán bộ đào tạo | Quản lý dữ liệu học vụ và tra cứu lịch sử học tập mẫu. |

Lệnh tạo hồ sơ giảng viên phục vụ các lớp demo nhưng không tạo tài khoản đăng nhập giảng viên.

Tài khoản demo mới tạo sử dụng mật khẩu mặc định:

`Demo2026!`

Mật khẩu chỉ được đặt mặc định khi tài khoản được tạo mới. Nếu các tài khoản demo đã tồn tại và muốn đặt lại mật khẩu trên môi trường local, chạy:

```bat
python manage.py seed_demo_data --reset-demo-passwords
```

Có thể chỉ định mật khẩu khác:

```bat
python manage.py seed_demo_data --password "MatKhauDemoMoi"
```

Nếu đang có học kỳ mở đăng ký hợp lệ, dữ liệu demo được gắn vào học kỳ đó.

Để chọn học kỳ cụ thể:

```bat
python manage.py seed_demo_data --term-id 3
```

Thay `3` bằng ID của một học kỳ đang mở và còn trong thời gian đăng ký.

Nếu chưa có học kỳ nào mở hợp lệ, lệnh tạo học kỳ riêng `DEMO-2026` để thử nghiệm.

**Lưu ý:** Lệnh `seed_demo_data` không tự tạo quan hệ môn tiên quyết. Muốn kiểm thử chức năng môn tiên quyết, cán bộ đào tạo cần thiết lập các quan hệ môn học tiên quyết trong chức năng quản lý môn học trước khi thực hiện đăng ký.

Chỉ sử dụng dữ liệu và tài khoản demo trên môi trường phát triển hoặc demo, không triển khai tài khoản mặc định ra môi trường thật.

Hướng dẫn kịch bản kiểm thử chi tiết nằm trong file [`CP_SAT_DEMO_GUIDE.md`](CP_SAT_DEMO_GUIDE.md).

## 9. Kiểm thử

Tại thư mục `backend`, chạy:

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

Bộ kiểm thử được tổ chức theo hai ứng dụng:

- `academic`: kiểm thử nghiệp vụ học vụ, đăng ký, điều kiện đăng ký và các API liên quan.
- `scheduler`: kiểm thử thuật toán tối ưu thời khóa biểu và các điều kiện của mô hình CP-SAT.

Các nội dung kiểm thử bao gồm lựa chọn lớp, xung đột ca học, số ngày đến trường, khoảng thời gian trống, buổi học ưu tiên, nhiều phương án, API đăng ký và dữ liệu demo.

Không sử dụng database đang vận hành để chạy test. Django tạo database kiểm thử riêng.

## 10. Vòng đời lớp học phần

- **Đóng đăng ký không đồng nghĩa với hủy lớp.** Khi học kỳ hết hạn và được chốt, các lớp có sĩ số thấp hơn `si_so_toi_thieu` được đánh dấu hủy. Những lớp đủ sĩ số được giữ lại để phục vụ tra cứu và lịch sử.
- **Không tự động xóa lớp học phần.** Lớp có dữ liệu đăng ký hoặc kết quả học tập được giữ lại để truy vết. API cũng chặn xóa nếu có `DangKy` hoặc `LichSuHocTap` tham chiếu đến lớp.
- **Không chuyển bản ghi lớp cũ sang học kỳ mới.** Việc thay đổi `hoc_ky` trên cùng ID sẽ làm thay đổi ý nghĩa lịch sử. Cán bộ đào tạo sử dụng chức năng sao chép để tạo lớp mới với mã lớp mới.
- Khi sao chép lớp, hệ thống chỉ sao chép thông tin tổ chức lớp như môn học, lịch học, giảng viên, phòng học và sĩ số. Không sao chép lượt đăng ký hoặc điểm của sinh viên.
- Các lớp thuộc học kỳ đã chốt không được chỉnh sửa theo quy tắc nghiệp vụ hiện tại.
- Chỉ được xóa thủ công lớp chưa có dữ liệu đăng ký hoặc lịch sử nếu thực sự là dữ liệu thừa. Không có tác vụ tự động xóa lớp học phần.

## 11. Lưu ý bảo mật và dữ liệu

- Không commit hoặc chia sẻ file `.env`; chỉ đưa file `.env.example` lên repository.
- Không sử dụng dữ liệu hoặc tài khoản demo như tài khoản thật.
- Không công khai mật khẩu tài khoản thực tế hoặc tài khoản kiểm thử nội bộ.
- Backup PostgreSQL trước khi thực hiện các thay đổi schema quan trọng.
- Không sử dụng `--fake` để bỏ qua migration khi chưa xác định nguyên nhân lỗi.
- Kiểm tra cấu hình môi trường trước khi triển khai Backend và Frontend.

## 12. Triển khai

Hệ thống được triển khai theo mô hình Frontend – Backend – Database:

- Frontend ReactJS/Vite triển khai trên Vercel.
- Backend Django REST Framework triển khai trên Render.
- PostgreSQL triển khai trên Neon.

Frontend giao tiếp với Backend thông qua REST API, trao đổi dữ liệu JSON và sử dụng JWT để xác thực người dùng.

Backend chịu trách nhiệm xử lý nghiệp vụ đăng ký tín chỉ, kiểm tra điều kiện đăng ký, quản lý dữ liệu học vụ và cung cấp API cho Frontend.

Chức năng tối ưu thời khóa biểu được xử lý trong ứng dụng `scheduler` thông qua Google OR-Tools CP-SAT.



test_gv_001 -> 015 mk: TestGV2026!
test_sv_001 -> 015 mk: TestSV2026! TestCB2026!