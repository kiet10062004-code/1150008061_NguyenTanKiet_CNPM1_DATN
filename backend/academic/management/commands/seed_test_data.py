"""Tạo dữ liệu kiểm thử cho sinh viên, giảng viên, môn, phòng và lớp học phần.

Lệnh chỉ dành cho môi trường phát triển/demo.
- Không xóa dữ liệu hiện có.
- Có thể chạy lại mà không nhân đôi dữ liệu do lệnh tạo.
- Không tự chuyển lớp cũ sang học kỳ khác.
- Không mở lại lớp đã hủy hoặc sửa thông tin lớp đã tồn tại ngoài việc bổ sung
  giảng viên/phòng còn thiếu cho các lớp TEST26-LHP-* do lệnh này quản lý.
- Không tạo đăng ký, điểm hoặc lịch sử học tập giả.
"""
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from academic.models import (
    GiangVien,
    HocKy,
    LopHocPhan,
    MonHoc,
    PhongHoc,
    SinhVien,
)


TEN_SINH_VIEN = [
    "Nguyễn Minh Anh", "Trần Gia Bảo", "Lê Hoàng Nam", "Phạm Ngọc Hà",
    "Võ Thành Đạt", "Đặng Thùy Linh", "Bùi Quốc Huy", "Đỗ Khánh Vy",
    "Hồ Đức Anh", "Ngô Phương Thảo", "Dương Nhật Minh", "Lý Tuấn Kiệt",
    "Phan Bảo Ngọc", "Mai Hoàng Phúc", "Trương Thanh Tâm",
]

TEN_GIANG_VIEN = [
    "Nguyễn Văn Hùng", "Trần Thị Mai", "Lê Quốc Bảo", "Phạm Minh Tuấn",
    "Võ Thị Thanh", "Đặng Hoàng Long", "Bùi Anh Khoa", "Đỗ Thị Ngọc",
    "Hồ Minh Quân", "Ngô Thị Lan", "Dương Quốc Việt", "Lý Thanh Bình",
    "Phan Đức Thành", "Mai Thị Hương", "Trương Minh Đức",
]

TEN_MON_HOC = [
    "Lập trình Python nâng cao",
    "Lập trình Java nâng cao",
    "Phát triển ứng dụng web",
    "Phát triển ứng dụng di động",
    "Cơ sở dữ liệu nâng cao",
    "Hệ quản trị cơ sở dữ liệu",
    "Phân tích và thiết kế hệ thống",
    "Kiến trúc phần mềm",
    "Kiểm thử phần mềm",
    "Công nghệ phần mềm nâng cao",
    "Cấu trúc dữ liệu và giải thuật",
    "Thuật toán nâng cao",
    "Trí tuệ nhân tạo",
    "Học máy cơ bản",
    "Khai phá dữ liệu",
    "An toàn thông tin",
    "Mạng máy tính nâng cao",
    "Điện toán đám mây",
    "Phát triển phần mềm DevOps",
    "Phân tích dữ liệu",
    "Xác suất thống kê ứng dụng",
    "Toán rời rạc nâng cao",
    "Tối ưu hóa tổ hợp",
    "Quản lý dự án phần mềm",
    "Giao diện người dùng và trải nghiệm",
    "Thiết kế UX/UI",
    "Hệ thống thông tin quản lý",
    "Thương mại điện tử",
    "Internet vạn vật",
    "Điện toán phân tán",
]

MA_MON_PREFIX = "TEST26-MH"
MSSV_PREFIX = "TEST26-SV-"
SV_USERNAME_PREFIX = "test_sv_"
GV_CODE_PREFIX = "TEST26-GV-"
GV_USERNAME_PREFIX = "test_gv_"
ROOM_PREFIX = "TEST26-PH-"
SECTION_PREFIX = "TEST26-LHP-"

# 28 khung giờ: 7 ngày (Thứ 2 đến Chủ nhật) x 4 ca.
SO_KHUNG_GIO = 28


class Command(BaseCommand):
    help = (
        "Tạo dữ liệu kiểm thử gồm sinh viên, giảng viên, môn học, phòng học và "
        "lớp học phần để kiểm thử giao diện và thuật toán CP-SAT."
    )

    def add_arguments(self, parser):
        parser.add_argument("--students", type=int, default=15,
                            help="Số sinh viên cần tạo (mặc định 15, tối đa 100).")
        parser.add_argument("--courses", type=int, default=30,
                            help="Số môn học cần tạo (mặc định 30, tối đa 30).")
        parser.add_argument("--teachers", type=int, default=15,
                            help="Số giảng viên/tài khoản giảng viên (mặc định 15, tối đa 50).")
        parser.add_argument("--rooms", type=int, default=15,
                            help="Số phòng học cần tạo (mặc định 15, tối đa 50).")
        parser.add_argument("--sections-per-course", type=int, default=2,
                            help="Số lớp cho mỗi môn (mặc định 2, từ 0 đến 4).")
        parser.add_argument("--term-id", type=int, default=None,
                            help="ID học kỳ đang trong thời hạn đăng ký; nếu bỏ trống, tự tìm kỳ phù hợp.")
        parser.add_argument("--password", default="TestSV2026!",
                            help="Mật khẩu cho tài khoản sinh viên mới (mặc định TestSV2026!).")
        parser.add_argument("--teacher-password", default="TestGV2026!",
                            help="Mật khẩu cho tài khoản giảng viên mới (mặc định TestGV2026!).")
        parser.add_argument("--reset-passwords", action="store_true",
                            help="Đặt lại mật khẩu cho các tài khoản sinh viên test_sv_* đã tồn tại.")
        parser.add_argument("--reset-teacher-passwords", action="store_true",
                            help="Đặt lại mật khẩu cho các tài khoản giảng viên test_gv_* đã tồn tại.")
        parser.add_argument("--no-classes", action="store_true",
                            help="Không tạo lớp học phần; vẫn tạo sinh viên, giảng viên, môn và phòng.")

    def handle(self, *args, **options):
        students_count = options["students"]
        courses_count = options["courses"]
        teachers_count = options["teachers"]
        rooms_count = options["rooms"]
        sections_count = 0 if options["no_classes"] else options["sections_per_course"]

        self._validate_options(
            students_count, courses_count, teachers_count, rooms_count,
            sections_count, options["password"], options["teacher_password"],
        )

        hoc_ky = None
        term_warning = None
        if courses_count and sections_count:
            try:
                hoc_ky = self._get_open_term(options.get("term_id"))
            except CommandError as exc:
                if options.get("term_id") is not None:
                    raise
                term_warning = str(exc)
                sections_count = 0

        counts = {
            "users_student": 0,
            "users_teacher": 0,
            "reset_student_passwords": 0,
            "reset_teacher_passwords": 0,
            "students": 0,
            "teachers": 0,
            "courses": 0,
            "rooms": 0,
            "sections": 0,
            "existing_sections": 0,
            "assigned_teachers": 0,
            "assigned_rooms": 0,
            "missing_teachers": 0,
            "missing_rooms": 0,
        }

        with transaction.atomic():
            sinh_viens = []
            for index in range(1, students_count + 1):
                name = self._student_name(index)
                student, user_created, password_reset, profile_created = self._get_or_create_profile(
                    model=SinhVien,
                    code_field="mssv",
                    code=f"{MSSV_PREFIX}{index:03d}",
                    username=f"{SV_USERNAME_PREFIX}{index:03d}",
                    name=name,
                    password=options["password"],
                    reset_password=options["reset_passwords"],
                    role="sinh_vien",
                )
                sinh_viens.append(student)
                counts["users_student"] += int(user_created)
                counts["reset_student_passwords"] += int(password_reset)
                counts["students"] += int(profile_created)

            giang_viens = []
            for index in range(1, teachers_count + 1):
                name = self._teacher_name(index)
                teacher, user_created, password_reset, profile_created = self._get_or_create_profile(
                    model=GiangVien,
                    code_field="ma_gv",
                    code=f"{GV_CODE_PREFIX}{index:03d}",
                    username=f"{GV_USERNAME_PREFIX}{index:03d}",
                    name=name,
                    password=options["teacher_password"],
                    reset_password=options["reset_teacher_passwords"],
                    role="giang_vien",
                )
                giang_viens.append(teacher)
                counts["users_teacher"] += int(user_created)
                counts["reset_teacher_passwords"] += int(password_reset)
                counts["teachers"] += int(profile_created)

            courses = []
            for index, name in enumerate(TEN_MON_HOC[:courses_count], start=1):
                code = f"{MA_MON_PREFIX}{index:03d}"
                credits = (index % 3) + 2  # 2, 3 hoặc 4 tín chỉ.
                course, created = MonHoc.objects.get_or_create(
                    ma_mon=code,
                    defaults={"ten_mon": name, "so_tin_chi": credits},
                )
                courses.append(course)
                counts["courses"] += int(created)

            rooms = []
            for index in range(1, rooms_count + 1):
                room, created = PhongHoc.objects.get_or_create(
                    ma_phong=f"{ROOM_PREFIX}{index:03d}",
                    defaults={"suc_chua": 40 + ((index - 1) % 3) * 10},
                )
                rooms.append(room)
                counts["rooms"] += int(created)

            if hoc_ky and courses and sections_count:
                for course_index, course in enumerate(courses):
                    for section_index in range(1, sections_count + 1):
                        # Các lớp cùng môn được bố trí ở các khung giờ khác nhau;
                        # lịch phân bố trên cả 7 ngày và 4 ca.
                        slot_index = (
                            course_index * 5 + 1 + (section_index - 1) * 9
                        ) % SO_KHUNG_GIO
                        thu = 2 + slot_index // 4
                        ca = 1 + slot_index % 4
                        ma_lop = f"{SECTION_PREFIX}{course_index + 1:03d}-{section_index:02d}"

                        section = LopHocPhan.objects.filter(ma_lop=ma_lop).first()
                        if section:
                            if section.mon_hoc_id != course.id or section.hoc_ky_id != hoc_ky.id:
                                raise CommandError(
                                    f"Mã lớp {ma_lop} đã tồn tại nhưng thuộc môn/học kỳ khác. "
                                    "Lệnh không tự chuyển lớp cũ sang học kỳ khác."
                                )
                            if (section.thu, section.ca) != (thu, ca):
                                # Không thay đổi lịch của lớp đã tồn tại; chỉ sử dụng lịch
                                # dự kiến khi tạo mới. Việc giữ nguyên lịch thủ công là an toàn.
                                pass
                            counts["existing_sections"] += 1
                        else:
                            section = LopHocPhan.objects.create(
                                hoc_ky=hoc_ky,
                                mon_hoc=course,
                                ma_lop=ma_lop,
                                giang_vien=None,
                                phong_hoc=None,
                                thu=thu,
                                ca=ca,
                                si_so_toi_da=40,
                                si_so_toi_thieu=10,
                                da_huy=False,
                            )
                            counts["sections"] += 1

                        # Chỉ bổ sung giảng viên/phòng còn thiếu cho lớp do seed quản lý.
                        # Không ghi đè quan hệ đã được cán bộ thiết lập và không mở lại lớp hủy.
                        if section.da_huy:
                            continue

                        changed_fields = []
                        if section.giang_vien_id is None and giang_viens:
                            teacher = self._find_available_teacher(
                                section, giang_viens, preferred_index=course_index + section_index
                            )
                            if teacher:
                                section.giang_vien = teacher
                                changed_fields.append("giang_vien")
                                counts["assigned_teachers"] += 1
                            else:
                                counts["missing_teachers"] += 1

                        if section.phong_hoc_id is None and rooms:
                            room = self._find_available_room(
                                section, rooms, preferred_index=course_index + section_index
                            )
                            if room:
                                if section.si_so_toi_da > room.suc_chua:
                                    # Chọn phòng khác có đủ sức chứa.
                                    room = self._find_available_room(
                                        section,
                                        [r for r in rooms if r.suc_chua >= section.si_so_toi_da],
                                        preferred_index=course_index + section_index,
                                    )
                                if room:
                                    section.phong_hoc = room
                                    changed_fields.append("phong_hoc")
                                    counts["assigned_rooms"] += 1
                                else:
                                    counts["missing_rooms"] += 1
                            else:
                                counts["missing_rooms"] += 1

                        if changed_fields:
                            section.save(update_fields=changed_fields)

        self._write_summary(counts, hoc_ky, sections_count, term_warning, options)

    def _validate_options(self, students, courses, teachers, rooms, sections, student_password, teacher_password):
        if not 0 <= students <= 100:
            raise CommandError("--students phải nằm trong khoảng 0 đến 100.")
        if not 0 <= courses <= len(TEN_MON_HOC):
            raise CommandError(f"--courses phải nằm trong khoảng 0 đến {len(TEN_MON_HOC)}.")
        if not 0 <= teachers <= 50:
            raise CommandError("--teachers phải nằm trong khoảng 0 đến 50.")
        if not 0 <= rooms <= 50:
            raise CommandError("--rooms phải nằm trong khoảng 0 đến 50.")
        if not 0 <= sections <= 4:
            raise CommandError("--sections-per-course phải nằm trong khoảng 0 đến 4.")
        if not any((students, courses, teachers, rooms)):
            raise CommandError("Cần tạo ít nhất một loại dữ liệu.")
        if students and not student_password:
            raise CommandError("--password không được để trống khi tạo tài khoản sinh viên.")
        if teachers and not teacher_password:
            raise CommandError("--teacher-password không được để trống khi tạo tài khoản giảng viên.")
        if student_password and len(student_password) < 6:
            raise CommandError("Mật khẩu sinh viên phải có ít nhất 6 ký tự.")
        if teacher_password and len(teacher_password) < 6:
            raise CommandError("Mật khẩu giảng viên phải có ít nhất 6 ký tự.")

    def _student_name(self, index):
        if index <= len(TEN_SINH_VIEN):
            return TEN_SINH_VIEN[index - 1]
        return f"Sinh viên kiểm thử {index:03d}"

    def _teacher_name(self, index):
        if index <= len(TEN_GIANG_VIEN):
            return TEN_GIANG_VIEN[index - 1]
        return f"Giảng viên kiểm thử {index:03d}"

    def _get_or_create_profile(self, model, code_field, code, username, name,
                               password, reset_password=False, role=""):
        """Tạo User + hồ sơ 1-1; không chiếm tài khoản thuộc vai trò khác."""
        User = get_user_model()
        user = User.objects.filter(username=username).first()
        user_created = False
        password_reset = False

        if user is None:
            user = User(username=username, first_name=name, is_active=True)
            user.set_password(password)
            user.save()
            user_created = True
        else:
            if role == "sinh_vien":
                has_other_role = (user.is_staff or getattr(user, "is_superuser", False)
                                   or hasattr(user, "giangvien") or hasattr(user, "canbodaotao"))
            elif role == "giang_vien":
                has_other_role = (user.is_staff or getattr(user, "is_superuser", False)
                                   or hasattr(user, "sinhvien") or hasattr(user, "canbodaotao"))
            else:
                has_other_role = False
            if not user.is_active:
                raise CommandError(f"Tài khoản {username} đang bị vô hiệu hóa; lệnh không tự kích hoạt lại.")
            if has_other_role:
                raise CommandError(
                    f"Tài khoản {username} đang thuộc vai trò khác; lệnh không tự chuyển vai trò."
                )
            if reset_password:
                user.set_password(password)
                user.save(update_fields=["password"])
                password_reset = True

        profile_by_user = model.objects.filter(user=user).first()
        profile_by_code = model.objects.filter(**{code_field: code}).first()

        if profile_by_user and getattr(profile_by_user, code_field) != code:
            raise CommandError(
                f"Tài khoản {username} đã liên kết với hồ sơ {getattr(profile_by_user, code_field)}; "
                "lệnh không tự thay đổi liên kết."
            )
        if profile_by_code and profile_by_code.user_id not in (None, user.id):
            raise CommandError(
                f"{code_field}={code} đã liên kết với tài khoản khác; lệnh không ghi đè liên kết."
            )
        if profile_by_user and profile_by_code and profile_by_user.pk != profile_by_code.pk:
            raise CommandError(f"Tài khoản {username} và mã hồ sơ {code} đang trỏ đến hai hồ sơ khác nhau.")

        profile = profile_by_code or profile_by_user
        profile_created = False
        if profile is None:
            profile = model.objects.create(**{code_field: code, "ho_ten": name, "user": user})
            profile_created = True
        else:
            updates = []
            if profile.user_id is None:
                profile.user = user
                updates.append("user")
            if not profile.ho_ten:
                profile.ho_ten = name
                updates.append("ho_ten")
            if updates:
                profile.save(update_fields=updates)

        return profile, user_created, password_reset, profile_created

    def _find_available_teacher(self, section, teachers, preferred_index=0):
        if not teachers or not section.hoc_ky_id:
            return None
        occupied = set(
            LopHocPhan.objects.filter(
                hoc_ky_id=section.hoc_ky_id,
                thu=section.thu,
                ca=section.ca,
                da_huy=False,
            ).exclude(pk=section.pk).exclude(giang_vien__isnull=True)
             .values_list("giang_vien_id", flat=True)
        )
        for teacher in self._rotate(teachers, preferred_index):
            if teacher.id not in occupied:
                return teacher
        return None

    def _find_available_room(self, section, rooms, preferred_index=0):
        if not rooms or not section.hoc_ky_id:
            return None
        occupied = set(
            LopHocPhan.objects.filter(
                hoc_ky_id=section.hoc_ky_id,
                thu=section.thu,
                ca=section.ca,
                da_huy=False,
            ).exclude(pk=section.pk).exclude(phong_hoc__isnull=True)
             .values_list("phong_hoc_id", flat=True)
        )
        for room in self._rotate(rooms, preferred_index):
            if room.id not in occupied:
                return room
        return None

    def _rotate(self, values, start):
        if not values:
            return []
        offset = start % len(values)
        return values[offset:] + values[:offset]

    def _get_open_term(self, term_id=None):
        now = timezone.now()
        valid_terms = HocKy.objects.filter(dang_mo_dang_ky=True, da_xu_ly_dong=False).filter(
            Q(gio_mo_dang_ky__isnull=True) | Q(gio_mo_dang_ky__lte=now),
            Q(gio_dong_dang_ky__isnull=True) | Q(gio_dong_dang_ky__gt=now),
        )

        if term_id is not None:
            try:
                term = HocKy.objects.get(pk=term_id)
            except HocKy.DoesNotExist as exc:
                raise CommandError(f"Không tìm thấy học kỳ ID={term_id}.") from exc
            if not valid_terms.filter(pk=term.pk).exists():
                raise CommandError(
                    f"Học kỳ ID={term_id} chưa mở hoặc đã quá thời hạn đăng ký."
                )
            return term

        term = valid_terms.order_by("-nam_hoc", "-loai", "-id").first()
        if term is None:
            raise CommandError(
                "Không tìm thấy học kỳ đang trong thời hạn đăng ký để tạo lớp học phần. "
                "Hãy mở một học kỳ, truyền --term-id ID, hoặc dùng --no-classes."
            )
        return term

    def _write_summary(self, counts, hoc_ky, sections_count, term_warning, options):
        self.stdout.write(self.style.SUCCESS("Đã hoàn tất tạo dữ liệu kiểm thử."))
        self.stdout.write(
            f"Sinh viên mới: {counts['students']}/{options['students']} | "
            f"Tài khoản SV mới: {counts['users_student']}"
        )
        self.stdout.write(
            f"Giảng viên mới: {counts['teachers']}/{options['teachers']} | "
            f"Tài khoản GV mới: {counts['users_teacher']}"
        )
        self.stdout.write(f"Môn học mới: {counts['courses']}/{options['courses']}")
        self.stdout.write(f"Phòng học mới: {counts['rooms']}/{options['rooms']}")

        if sections_count and hoc_ky:
            self.stdout.write(f"Học kỳ gắn lớp: {hoc_ky} (ID={hoc_ky.id})")
            self.stdout.write(
                f"Lớp học phần mới: {counts['sections']} | Lớp đã tồn tại giữ nguyên: {counts['existing_sections']}"
            )
            self.stdout.write(
                f"Đã gán giảng viên cho lớp: {counts['assigned_teachers']} | "
                f"Đã gán phòng cho lớp: {counts['assigned_rooms']}"
            )
            if counts["missing_teachers"] or counts["missing_rooms"]:
                self.stdout.write(self.style.WARNING(
                    f"Còn thiếu giảng viên: {counts['missing_teachers']}; "
                    f"còn thiếu phòng: {counts['missing_rooms']}. Có thể do xung đột lịch với dữ liệu có sẵn."
                ))
        else:
            self.stdout.write("Không tạo lớp học phần trong lượt chạy này.")
            if term_warning:
                self.stdout.write(self.style.WARNING(term_warning))
                self.stdout.write("Sau khi mở học kỳ, chạy lại lệnh để bổ sung lớp học phần.")

        if counts["users_student"] or counts["reset_student_passwords"]:
            self.stdout.write(self.style.WARNING(
                f"Tài khoản SV mới/được reset dùng mật khẩu: {options['password']}"
            ))
        if counts["users_teacher"] or counts["reset_teacher_passwords"]:
            self.stdout.write(self.style.WARNING(
                f"Tài khoản GV mới/được reset dùng mật khẩu: {options['teacher_password']}"
            ))
        self.stdout.write("Không tạo đăng ký, điểm hoặc lịch sử học tập giả; không xóa dữ liệu cũ.")
