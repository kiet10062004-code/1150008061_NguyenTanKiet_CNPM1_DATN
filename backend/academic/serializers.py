from django.contrib.auth.models import User
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.validators import UniqueTogetherValidator, UniqueValidator

from .models import (
    MonHoc,  MonTienQuyet,PhuongAnThoiKhoaBieu, LopHocPhan, GiangVien, PhongHoc, SinhVien, DangKy, CA_GIO, HocKy, CanBoDaoTao,
)


def _lay_gia_tri(serializer, attrs, ten):
    if ten in attrs:
        return attrs[ten]
    return getattr(serializer.instance, ten, None)




class HocKySerializer(serializers.ModelSerializer):
    ten_hien_thi = serializers.SerializerMethodField()

    class Meta:
        model = HocKy
        fields = [
            "id", "loai", "nam_hoc", "ngay_bat_dau", "ngay_ket_thuc",
            "dang_mo_dang_ky", "tin_chi_toi_da",
            "gio_mo_dang_ky", "gio_dong_dang_ky",
            "da_xu_ly_dong", "cho_phep_cai_thien", "ten_hien_thi",
        ]

        read_only_fields = [
            "da_xu_ly_dong",
        ]

        validators = [
            UniqueTogetherValidator(
                queryset=HocKy.objects.all(),
                fields=["loai", "nam_hoc"],
                message="Học kỳ này của năm học đã tồn tại.",
            )
        ]

    def get_ten_hien_thi(self, obj):
        return str(obj)

    def to_internal_value(self, data):
        if hasattr(data, "items"):
            data = {k: v for k, v in data.items()}

        for k in (
            "ngay_bat_dau",
            "ngay_ket_thuc",
            "gio_mo_dang_ky",
            "gio_dong_dang_ky",
        ):
            if data.get(k) == "":
                data[k] = None

        return super().to_internal_value(data)


    def validate(self, attrs):
        lay = lambda k: _lay_gia_tri(self, attrs, k)

        now = timezone.now()
        mo = lay("gio_mo_dang_ky")
        dong = lay("gio_dong_dang_ky")
        bat_dau = lay("ngay_bat_dau")
        ket_thuc = lay("ngay_ket_thuc")
        tin_chi = lay("tin_chi_toi_da")

        if tin_chi is not None and tin_chi < 1:
            raise serializers.ValidationError({
                "tin_chi_toi_da": "Giới hạn tín chỉ phải từ 1 trở lên."
            })

        if bat_dau and ket_thuc and bat_dau > ket_thuc:
            raise serializers.ValidationError({
                "ngay_ket_thuc": "Ngày kết thúc phải sau ngày bắt đầu."
            })

        dang_mo = lay("dang_mo_dang_ky")

        if dang_mo:
            if not mo:
                raise serializers.ValidationError({
                    "gio_mo_dang_ky": "Vui lòng nhập thời gian mở đăng ký."
                })

            if not dong:
                raise serializers.ValidationError({
                    "gio_dong_dang_ky": "Vui lòng nhập thời gian đóng đăng ký."
                })

        if bool(mo) != bool(dong):
            raise serializers.ValidationError({
                "gio_mo_dang_ky": "Cần nhập đầy đủ thời gian mở và đóng đăng ký."
            })

        if mo and dong:
            if mo >= dong:
                raise serializers.ValidationError({
                    "gio_dong_dang_ky": "Giờ đóng đăng ký phải sau giờ mở đăng ký."
                })

            hoc_ky_trung = HocKy.objects.filter(
                da_xu_ly_dong=False,
                gio_mo_dang_ky__lt=dong,
                gio_dong_dang_ky__gt=mo,
            )

            if self.instance:
                hoc_ky_trung = hoc_ky_trung.exclude(
                    pk=self.instance.pk
                )

            if hoc_ky_trung.exists():
                if self.instance is None and dang_mo:
                    hoc_ky_trung = hoc_ky_trung.exclude(
                        dang_mo_dang_ky=True
                    )

                if hoc_ky_trung.exists():
                    raise serializers.ValidationError({
                        "gio_mo_dang_ky": "Thời gian đăng ký bị trùng với một học kỳ khác."
                    })

        if dang_mo:
            if lay("da_xu_ly_dong"):
                raise serializers.ValidationError({
                    "dang_mo_dang_ky": "Học kỳ đã chốt đăng ký, không thể mở lại. Hãy tạo học kỳ mới."
                })

            if dong <= now:
                raise serializers.ValidationError({
                    "gio_dong_dang_ky": "Giờ đóng đăng ký đã qua. Hãy chọn thời điểm trong tương lai."
                })

        if self.instance and self.instance.da_xu_ly_dong:
            if (
                mo != self.instance.gio_mo_dang_ky
                or dong != self.instance.gio_dong_dang_ky
            ):
                raise serializers.ValidationError({
                    "gio_dong_dang_ky": (
                        "Học kỳ đã chốt đăng ký, không thể thay đổi thời gian. "
                        "Hãy tạo học kỳ mới."
                    )
                })

        if (
            self.instance
            and self.instance.dang_mo_dang_ky
            and mo != self.instance.gio_mo_dang_ky
        ):
            raise serializers.ValidationError({
                "gio_mo_dang_ky": "Không thể thay đổi giờ mở của học kỳ đang mở."
            })

        return attrs




class LopHocPhanSerializer(serializers.ModelSerializer):
    ma_mon = serializers.CharField(source="mon_hoc.ma_mon", read_only=True)
    ten_mon = serializers.CharField(source="mon_hoc.ten_mon", read_only=True)
    so_tin_chi = serializers.IntegerField(source="mon_hoc.so_tin_chi", read_only=True)
    ten_giang_vien = serializers.CharField(source="giang_vien.ho_ten", read_only=True, default="")
    ten_phong = serializers.CharField(source="phong_hoc.ma_phong", read_only=True, default="")
    ca_hien_thi = serializers.SerializerMethodField()
    si_so_da_dang_ky = serializers.IntegerField(read_only=True)
    con_cho_trong = serializers.BooleanField(read_only=True)
    da_huy = serializers.BooleanField(read_only=True)

    class Meta:
        model = LopHocPhan
        fields = [
            "id", "ma_lop", "ma_mon", "ten_mon", "so_tin_chi", "ten_giang_vien", "ten_phong",
            "thu", "ca", "ca_hien_thi", "si_so_toi_da", "si_so_da_dang_ky", "con_cho_trong", "da_huy",
        ]

    def get_ca_hien_thi(self, obj):
        return CA_GIO.get(obj.ca, "")


class MonHocSerializer(serializers.ModelSerializer):
    lop_hoc_phan = LopHocPhanSerializer(many=True, read_only=True)
    trang_thai_hoc = serializers.SerializerMethodField()
    # Giữ hai trường tương thích với giao diện cũ.
    da_hoc = serializers.SerializerMethodField()
    da_dat = serializers.SerializerMethodField()

    class Meta:
        model = MonHoc
        fields = ["id", "ma_mon", "ten_mon", "so_tin_chi", "lop_hoc_phan", "trang_thai_hoc", "da_hoc", "da_dat"]

    def get_trang_thai_hoc(self, obj):
        return self.context.get("trang_thai_map", {}).get(obj.id, "hoc_moi")

    def get_da_hoc(self, obj):
        return self.get_trang_thai_hoc(obj) != "hoc_moi"

    def get_da_dat(self, obj):
        trang_thai = self.get_trang_thai_hoc(obj)
        if trang_thai == "cai_thien":
            return True
        if trang_thai == "hoc_lai":
            return False
        return None


class DangKySerializer(serializers.ModelSerializer):
    lop_hoc_phan_detail = LopHocPhanSerializer(source="lop_hoc_phan", read_only=True)
    co_the_huy = serializers.SerializerMethodField()
    han_huy_dang_ky = serializers.DateTimeField(source="lop_hoc_phan.hoc_ky.gio_dong_dang_ky", read_only=True, allow_null=True)
    hoc_ky_hien_thi = serializers.SerializerMethodField()

    class Meta:
        model = DangKy
        fields = ["id", "sinh_vien", "lop_hoc_phan", "lop_hoc_phan_detail", "ngay_dang_ky", "diem_tong_ket", "da_dat", "loai", "co_the_huy", "han_huy_dang_ky", "hoc_ky_hien_thi"]
        read_only_fields = ["ngay_dang_ky", "sinh_vien", "diem_tong_ket", "da_dat", "loai", "co_the_huy"]
        validators = []  # việc kiểm tra trùng đăng ký do view xử lý (thông báo tiếng Việt, trong transaction)

    def get_hoc_ky_hien_thi(self, obj):
        hoc_ky = obj.lop_hoc_phan.hoc_ky
        return str(hoc_ky) if hoc_ky else "Chưa xếp học kỳ"

    def get_co_the_huy(self, obj):
        hoc_ky = obj.lop_hoc_phan.hoc_ky
        now = timezone.now()
        return bool(
            hoc_ky and hoc_ky.dang_mo_dang_ky and not hoc_ky.da_xu_ly_dong
            and (not hoc_ky.gio_mo_dang_ky or now >= hoc_ky.gio_mo_dang_ky)
            and (not hoc_ky.gio_dong_dang_ky or now <= hoc_ky.gio_dong_dang_ky)
            and obj.da_dat is None and not obj.lop_hoc_phan.da_huy
        )



class DangKyQuanTriSerializer(serializers.ModelSerializer):
    lop_hoc_phan_detail = LopHocPhanSerializer(
        source="lop_hoc_phan",
        read_only=True
    )

    mssv = serializers.CharField(
        source="sinh_vien.mssv",
        read_only=True
    )

    ten_sinh_vien = serializers.CharField(
        source="sinh_vien.ho_ten",
        read_only=True
    )

    class Meta:
        model = DangKy
        fields = [
            "id",
            "mssv",
            "ten_sinh_vien",
            "lop_hoc_phan",
            "lop_hoc_phan_detail",
            "ngay_dang_ky",
            "diem_tong_ket",
            "da_dat",
        ]
        read_only_fields = fields
        
class ThongTinCaNhanSerializer(serializers.ModelSerializer):
    ho_ten = serializers.SerializerMethodField()
    vai_tro = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["username", "is_staff", "ho_ten", "vai_tro"]

    def get_ho_ten(self, obj):
        if hasattr(obj, "canbodaotao"):
            return obj.canbodaotao.ho_ten
        if hasattr(obj, "giangvien"):
            return obj.giangvien.ho_ten
        if hasattr(obj, "sinhvien"):
            return obj.sinhvien.ho_ten
        return obj.username

    def get_vai_tro(self, obj):
        if hasattr(obj, "canbodaotao"):
            return "can_bo_dao_tao"
        if obj.is_staff:
            return "quan_tri"
        if hasattr(obj, "giangvien"):
            return "giang_vien"
        if hasattr(obj, "sinhvien"):
            return "sinh_vien"
        return "khac"



class PhongHocSerializer(serializers.ModelSerializer):
    class Meta:
        model = PhongHoc
        fields = ["id", "ma_phong", "suc_chua"]
        extra_kwargs = {"suc_chua": {"min_value": 1}}


class MonHocQuanTriSerializer(serializers.ModelSerializer):
    class Meta:
        model = MonHoc
        fields = ["id", "ma_mon", "ten_mon", "so_tin_chi"]
        extra_kwargs = {"so_tin_chi": {"min_value": 1}}


class MonTienQuyetSerializer(serializers.ModelSerializer):
    ma_mon = serializers.CharField(
        source="mon_hoc.ma_mon",
        read_only=True,
    )
    ten_mon = serializers.CharField(
        source="mon_hoc.ten_mon",
        read_only=True,
    )
    ma_mon_tien_quyet = serializers.CharField(
        source="mon_tien_quyet.ma_mon",
        read_only=True,
    )
    ten_mon_tien_quyet = serializers.CharField(
        source="mon_tien_quyet.ten_mon",
        read_only=True,
    )

    class Meta:
        model = MonTienQuyet
        fields = [
            "id",
            "mon_hoc",
            "mon_tien_quyet",
            "ghi_chu",
            "ma_mon",
            "ten_mon",
            "ma_mon_tien_quyet",
            "ten_mon_tien_quyet",
        ]
        validators = []

    def validate(self, attrs):
        mon_hoc = attrs.get(
            "mon_hoc",
            self.instance.mon_hoc if self.instance else None,
        )
        mon_tien_quyet = attrs.get(
            "mon_tien_quyet",
            self.instance.mon_tien_quyet if self.instance else None,
        )

        if mon_hoc and mon_tien_quyet:
            if mon_hoc.pk == mon_tien_quyet.pk:
                raise serializers.ValidationError({
                    "mon_tien_quyet": "Một môn học không thể là tiên quyết của chính nó."
                })

            quan_he_trung = MonTienQuyet.objects.filter(
                mon_hoc=mon_hoc,
                mon_tien_quyet=mon_tien_quyet,
            )

            if self.instance:
                quan_he_trung = quan_he_trung.exclude(
                    pk=self.instance.pk
                )

            if quan_he_trung.exists():
                raise serializers.ValidationError({
                    "mon_tien_quyet": "Quan hệ môn tiên quyết này đã tồn tại."
                })
                        # Chặn vòng lặp môn tiên quyết
            cac_quan_he = MonTienQuyet.objects.all()
            if self.instance:
                cac_quan_he = cac_quan_he.exclude(pk=self.instance.pk)
            can_xet, da_xet = [mon_tien_quyet.pk], set()
            while can_xet:
                mon_id = can_xet.pop()
                if mon_id == mon_hoc.pk:
                    raise serializers.ValidationError({
                        "mon_tien_quyet": "Không thể thêm vì sẽ tạo vòng lặp môn tiên quyết."
                    })
                if mon_id not in da_xet:
                    da_xet.add(mon_id)
                    can_xet.extend(
                        cac_quan_he.filter(mon_hoc_id=mon_id)
                        .values_list("mon_tien_quyet_id", flat=True)
                    )
        return attrs

class LopHocPhanQuanTriSerializer(serializers.ModelSerializer):
    ten_mon = serializers.CharField(source="mon_hoc.ten_mon", read_only=True)
    hoc_ky_hien_thi = serializers.SerializerMethodField()
    ca_hien_thi = serializers.SerializerMethodField()
    trang_thai_hien_thi = serializers.SerializerMethodField()
    hoc_ky_da_chot = serializers.SerializerMethodField()
    si_so_da_dang_ky = serializers.IntegerField(read_only=True)
    ma_lop = serializers.CharField(
        max_length=30,
        validators=[UniqueValidator(queryset=LopHocPhan.objects.all(), message="Mã lớp này đã được sử dụng.")],
    )

    class Meta:
        model = LopHocPhan
        fields = [
            "id", "ma_lop", "hoc_ky", "hoc_ky_hien_thi", "mon_hoc", "ten_mon", "giang_vien", "phong_hoc",
            "thu", "ca", "ca_hien_thi", "si_so_toi_da", "si_so_toi_thieu", "si_so_da_dang_ky", "da_huy", "trang_thai_hien_thi", "hoc_ky_da_chot",
        ]
        # Tắt validator tự sinh từ UniqueConstraint (DRF bỏ qua `condition`, bắt buộc phòng/GV, báo lỗi tiếng Anh).
        # Toàn bộ việc kiểm tra trùng đã làm trong validate() bên dưới; DB constraint vẫn là lớp chặn cuối cùng.
        validators = []

    def get_ca_hien_thi(self, obj):
        return CA_GIO.get(obj.ca, "")

    def get_hoc_ky_hien_thi(self, obj):
        return str(obj.hoc_ky) if obj.hoc_ky_id else "Chưa xếp học kỳ"

    def get_hoc_ky_da_chot(self, obj):
        hk = obj.hoc_ky
        now = timezone.now()
        return bool(hk and (hk.da_xu_ly_dong or (hk.gio_dong_dang_ky and hk.gio_dong_dang_ky <= now)))

    def get_trang_thai_hien_thi(self, obj):
        # Đóng đăng ký không đồng nghĩa với hủy lớp. Chỉ da_huy=True mới là lớp bị hủy.
        if obj.da_huy:
            return "Đã hủy"
        hk = obj.hoc_ky
        if not hk:
            return "Chưa xếp học kỳ"
        now = timezone.now()
        if hk.da_xu_ly_dong or (hk.gio_dong_dang_ky and now > hk.gio_dong_dang_ky):
            return "Đã đóng đăng ký"
        if hk.gio_mo_dang_ky and now < hk.gio_mo_dang_ky:
            return "Chưa mở đăng ký"
        if not hk.dang_mo_dang_ky:
            # Chỉ gọi là đã đóng sau khi hệ thống chốt/đến hạn; học kỳ chưa mở
            # nhưng chưa chốt vẫn là trạng thái chuẩn bị, không phải lớp bị hủy.
            return "Chưa mở đăng ký"
        if obj.si_so_da_dang_ky >= obj.si_so_toi_da:
            return "Đã đầy"
        return "Đang mở"

    def validate(self, attrs):
        lay = lambda k: _lay_gia_tri(self, attrs, k)

        hoc_ky = lay("hoc_ky")
        if hoc_ky is None:
            raise serializers.ValidationError({"hoc_ky": "Phải chọn học kỳ cho lớp học phần."})

        toi_da, toi_thieu = lay("si_so_toi_da"), lay("si_so_toi_thieu")
        if toi_da is not None and toi_da < 1:
            raise serializers.ValidationError({"si_so_toi_da": "Sĩ số tối đa phải từ 1 trở lên."})
        if toi_da is not None and toi_thieu is not None and toi_thieu > toi_da:
            raise serializers.ValidationError({"si_so_toi_thieu": "Sĩ số tối thiểu không được lớn hơn sĩ số tối đa."})

        phong, giang_vien = lay("phong_hoc"), lay("giang_vien")
        if phong and toi_da is not None and toi_da > phong.suc_chua:
            raise serializers.ValidationError(
                {"si_so_toi_da": f"Vượt sức chứa phòng {phong.ma_phong} ({phong.suc_chua} chỗ)."}
            )

        # Lớp đang hoạt động không được trùng phòng / giảng viên cùng học kỳ, thứ, ca
        if not lay("da_huy"):
            cung_gio = LopHocPhan.objects.filter(
                hoc_ky=hoc_ky, thu=lay("thu"), ca=lay("ca"), da_huy=False
            )
            if self.instance:
                cung_gio = cung_gio.exclude(pk=self.instance.pk)
            for truong, doi_tuong, ten in (("phong_hoc", phong, "Phòng"), ("giang_vien", giang_vien, "Giảng viên")):
                if doi_tuong:
                    lop_trung = cung_gio.filter(**{truong: doi_tuong}).first()
                    if lop_trung:
                        raise serializers.ValidationError(
                            {truong: f"{ten} đã có lớp {lop_trung.ma_lop} cùng thứ và ca này."}
                        )

        # Lớp thuộc học kỳ đã chốt là dữ liệu lịch sử. Không sửa lại thuộc tính
        # của bản ghi cũ; nếu cần mở lại môn ở kỳ mới thì tạo một lớp mới bằng API sao chép.
        if self.instance:
            hk_cu = self.instance.hoc_ky
            now = timezone.now()
            da_dong = bool(hk_cu and (
                hk_cu.da_xu_ly_dong
                or (hk_cu.gio_dong_dang_ky and hk_cu.gio_dong_dang_ky <= now)
            ))
            if da_dong and attrs:
                raise serializers.ValidationError({
                    "detail": "Lớp thuộc học kỳ đã chốt nên chỉ xem được, không chỉnh sửa. Hãy sao chép lớp sang học kỳ mới."
                })

        # Không chuyển bản ghi lớp đã tồn tại sang học kỳ khác. Lịch sử DangKy/LichSuHocTap
        # trỏ đến cùng ID; chuyển kỳ sẽ làm thay đổi ngữ nghĩa của dữ liệu lịch sử.
        if self.instance and hoc_ky != self.instance.hoc_ky:
            raise serializers.ValidationError({
                "hoc_ky": "Không chuyển lớp cũ sang học kỳ khác. Hãy dùng chức năng Sao chép sang học kỳ mới để tạo lớp mới, không mang theo đăng ký/kết quả cũ."
            })

        # Lớp đã có sinh viên đăng ký: không đổi giờ học / môn, không giảm sĩ số dưới số đã đăng ký
        if self.instance:
            da_dang_ky = self.instance.si_so_da_dang_ky
            if da_dang_ky:
                if toi_da is not None and toi_da < da_dang_ky:
                    raise serializers.ValidationError(
                        {"si_so_toi_da": f"Đã có {da_dang_ky} sinh viên đăng ký, không thể đặt sĩ số tối đa thấp hơn."}
                    )
                if (lay("thu"), lay("ca")) != (self.instance.thu, self.instance.ca):
                    raise serializers.ValidationError(
                        "Lớp đã có sinh viên đăng ký, không được đổi thứ/ca học (sẽ gây trùng lịch của sinh viên)."
                    )
                if lay("mon_hoc") != self.instance.mon_hoc:
                    raise serializers.ValidationError("Lớp đã có sinh viên đăng ký, không được đổi môn học.")
        return attrs


class _TaiKhoanBaseSerializer(serializers.ModelSerializer):
    username = serializers.CharField(write_only=True, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    da_co_tai_khoan = serializers.SerializerMethodField()
    ten_dang_nhap = serializers.CharField(source="user.username", read_only=True, default="")

    def get_da_co_tai_khoan(self, obj):
        return obj.user_id is not None

    def validate(self, attrs):
        username = (attrs.get("username") or "").strip()
        password = attrs.get("password") or ""
        user_hien_tai = self.instance.user if self.instance else None

        if username:
            trung = User.objects.filter(username=username)
            if user_hien_tai:
                trung = trung.exclude(pk=user_hien_tai.pk)
            if trung.exists():
                raise serializers.ValidationError({"username": "Tên đăng nhập này đã tồn tại."})
        if password and len(password) < 6:
            raise serializers.ValidationError({"password": "Mật khẩu phải có ít nhất 6 ký tự."})
        if not user_hien_tai and bool(username) != bool(password):
            raise serializers.ValidationError("Cần nhập đủ cả tên đăng nhập và mật khẩu để tạo tài khoản.")
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        username = (validated_data.pop("username", "") or "").strip()
        password = validated_data.pop("password", "") or ""
        instance = self.Meta.model.objects.create(**validated_data)
        if username and password:
            instance.user = User.objects.create_user(username=username, password=password)
            instance.save(update_fields=["user"])
        return instance

    @transaction.atomic
    def update(self, instance, validated_data):
        username = (validated_data.pop("username", "") or "").strip()
        password = validated_data.pop("password", "") or ""
        instance = super().update(instance, validated_data)
        if instance.user:
            if username:
                instance.user.username = username
            if password:
                instance.user.set_password(password)
            if username or password:
                instance.user.save()
        elif username and password:
            instance.user = User.objects.create_user(username=username, password=password)
            instance.save(update_fields=["user"])
        return instance


class GiangVienQuanTriSerializer(_TaiKhoanBaseSerializer):
    class Meta:
        model = GiangVien
        fields = ["id", "ma_gv", "ho_ten", "username", "password", "da_co_tai_khoan", "ten_dang_nhap"]


class SinhVienQuanTriSerializer(_TaiKhoanBaseSerializer):
    class Meta:
        model = SinhVien
        fields = ["id", "mssv", "ho_ten", "username", "password", "da_co_tai_khoan", "ten_dang_nhap"]


class CanBoDaoTaoQuanTriSerializer(_TaiKhoanBaseSerializer):
    class Meta:
        model = CanBoDaoTao
        fields = ["id", "ma_cb", "ho_ten", "username", "password", "da_co_tai_khoan", "ten_dang_nhap"]