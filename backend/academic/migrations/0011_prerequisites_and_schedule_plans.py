from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):
    dependencies = [("academic", "0010_lich_su_hoc_tap")]

    operations = [
        migrations.CreateModel(
            name="MonTienQuyet",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("ghi_chu", models.CharField(blank=True, default="", max_length=255)),
                ("mon_hoc", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="tien_quyet", to="academic.monhoc", verbose_name="môn học")),
                ("mon_tien_quyet", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="la_tien_quyet_cua", to="academic.monhoc", verbose_name="môn tiên quyết")),
            ],
            options={"verbose_name": "môn tiên quyết", "verbose_name_plural": "môn tiên quyết", "ordering": ["mon_hoc__ma_mon", "mon_tien_quyet__ma_mon"]},
        ),
        migrations.AddConstraint(
            model_name="montienquyet",
            constraint=models.UniqueConstraint(fields=("mon_hoc", "mon_tien_quyet"), name="uniq_mon_tien_quyet_pair"),
        ),
        migrations.CreateModel(
            name="PhuongAnThoiKhoaBieu",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("ten_phuong_an", models.CharField(max_length=100)),
                ("lop_hoc_phan_ids", models.JSONField(default=list)),
                ("so_ngay", models.PositiveSmallIntegerField(default=0)),
                ("so_khoang_trong", models.PositiveSmallIntegerField(default=0)),
                ("tong_tin_chi", models.PositiveSmallIntegerField(default=0)),
                ("ngay_tao", models.DateTimeField(auto_now_add=True)),
                ("ngay_cap_nhat", models.DateTimeField(auto_now=True)),
                ("hoc_ky", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="phuong_an_thoi_khoa_bieu", to="academic.hocky")),
                ("sinh_vien", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="phuong_an_thoi_khoa_bieu", to="academic.sinhvien")),
            ],
            options={"verbose_name": "phương án thời khóa biểu", "verbose_name_plural": "phương án thời khóa biểu", "ordering": ["-ngay_cap_nhat", "ten_phuong_an", "id"]},
        ),
        migrations.AddConstraint(
            model_name="phuonganthoikhoabieu",
            constraint=models.UniqueConstraint(fields=("sinh_vien", "hoc_ky", "ten_phuong_an"), name="uniq_tkb_plan_student_term_name"),
        ),
    ]
