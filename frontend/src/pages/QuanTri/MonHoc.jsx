import QuanTriTable from "../../components/QuanTriTable";

export default function QuanTriMonHoc() {
  return (
    <QuanTriTable
      loai="monHoc"
      tieuDe="Môn học"
      columns={[
        { key: "ma_mon", label: "Mã môn", mono: true },
        { key: "ten_mon", label: "Tên môn" },
        { key: "so_tin_chi", label: "Số tín chỉ" },
      ]}
      fields={[
        { name: "ma_mon", label: "Mã môn", required: true },
        { name: "ten_mon", label: "Tên môn", required: true },
        { name: "so_tin_chi", label: "Số tín chỉ", type: "number", required: true },
      ]}
    />
  );
}
