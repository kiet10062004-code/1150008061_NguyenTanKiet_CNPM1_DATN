import QuanTriTable from "../../components/QuanTriTable";

export default function QuanTriMonTienQuyet() {
  return (
    <QuanTriTable
      loai="monTienQuyet"
      tieuDe="Môn tiên quyết"
      columns={[
        { key: "ma_mon", label: "Môn cần đăng ký", mono: true, render: (row) => <><strong>{row.ma_mon}</strong><span className="table-subtext">{row.ten_mon}</span></> },
        { key: "ma_mon_tien_quyet", label: "Môn phải đạt trước", mono: true, render: (row) => <><strong>{row.ma_mon_tien_quyet}</strong><span className="table-subtext">{row.ten_mon_tien_quyet}</span></> },
        { key: "ghi_chu", label: "Ghi chú" },
      ]}
      fields={[
        { name: "mon_hoc", label: "Môn học cần đăng ký", remoteLoai: "monHoc", remoteCodeKey: "ma_mon", remoteLabelKey: "ten_mon", required: true },
        { name: "mon_tien_quyet", label: "Môn tiên quyết phải đạt", remoteLoai: "monHoc", remoteCodeKey: "ma_mon", remoteLabelKey: "ten_mon", required: true },
        { name: "ghi_chu", label: "Ghi chú" },
      ]}
    />
  );
}
