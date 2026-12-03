from django.db import migrations, models
import django.db.models.deletion


def sao_chep_lich_su(apps, schema_editor):
    DangKy = apps.get_model("academic", "DangKy")
    LichSuHocTap = apps.get_model("academic", "LichSuHocTap")
    # Sao chép cả bản ghi chưa có kết quả để bảo toàn lịch sử cũ.
    for dk in DangKy.objects.select_related("lop_hoc_phan").iterator():
        lop = dk.lop_hoc_phan
        LichSuHocTap.objects.get_or_create(
            sinh_vien_id=dk.sinh_vien_id,
            mon_hoc_id=lop.mon_hoc_id,
            lop_hoc_phan_id=lop.pk,
            nguon="dang_ky_cu",
            defaults={
                "hoc_ky_id": lop.hoc_ky_id,
                "da_dat": dk.da_dat,
                "ngay_tao": dk.ngay_dang_ky,
            },
        )


def khong_lam_gi(apps, schema_editor):
    # Không xóa dữ liệu lịch sử đã chuyển vì có thể đã được cập nhật sau migration.
    pass


class Migration(migrations.Migration):
    dependencies = [("academic", "0009_dangky_loai_hocky_cho_phep_cai_thien")]
    operations = [
        migrations.CreateModel(
            name="LichSuHocTap",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("da_dat", models.BooleanField(blank=True, null=True)),
                ("nguon", models.CharField(choices=[("nhap_truc_tiep", "Nhập trực tiếp"), ("dang_ky_cu", "Chuyển từ đăng ký cũ")], default="nhap_truc_tiep", max_length=20)),
                ("ghi_chu", models.CharField(blank=True, default="", max_length=255)),
                ("ngay_tao", models.DateTimeField(auto_now_add=True)),
                ("ngay_cap_nhat", models.DateTimeField(auto_now=True)),
                ("hoc_ky", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, to="academic.hocky")),
                ("lop_hoc_phan", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="lich_su_hoc_tap", to="academic.lophocphan")),
                ("mon_hoc", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="lich_su_sinh_vien", to="academic.monhoc")),
                ("sinh_vien", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="lich_su_hoc_tap", to="academic.sinhvien")),
            ],
            options={"verbose_name": "lịch sử học tập", "verbose_name_plural": "lịch sử học tập", "ordering": ["mon_hoc__ma_mon", "-ngay_cap_nhat"]},
        ),
        migrations.RunPython(sao_chep_lich_su, khong_lam_gi),
        migrations.AddConstraint(
            model_name="lichsuhoctap",
            constraint=models.UniqueConstraint(
                fields=("sinh_vien", "mon_hoc"),
                condition=models.Q(nguon="nhap_truc_tiep", lop_hoc_phan__isnull=True),
                name="uniq_lich_su_nhap_truc_tiep_sv_mon",
            ),
        ),
    ]
