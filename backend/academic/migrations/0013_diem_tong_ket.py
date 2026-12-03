from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("academic", "0012_remove_mon_tien_quyet")]

    operations = [
        migrations.AddField(
            model_name="dangky",
            name="diem_tong_ket",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=4, null=True, verbose_name="điểm tổng kết"),
        ),
        migrations.AddField(
            model_name="lichsuhoctap",
            name="diem_tong_ket",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=4, null=True, verbose_name="điểm tổng kết"),
        ),
        migrations.AlterField(
            model_name="lichsuhoctap",
            name="nguon",
            field=models.CharField(choices=[("nhap_truc_tiep", "Lịch sử nhập bổ sung cũ"), ("dang_ky_cu", "Chuyển từ đăng ký cũ"), ("ket_qua_lop", "Kết quả từ lớp học phần")], default="nhap_truc_tiep", max_length=20),
        ),
    ]
