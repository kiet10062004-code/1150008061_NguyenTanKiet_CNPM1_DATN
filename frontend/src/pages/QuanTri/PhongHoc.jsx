import QuanTriTable from "../../components/QuanTriTable";

export default function QuanTriPhongHoc() {
  return (
    <QuanTriTable
      loai="phongHoc"
      tieuDe="Phòng học"
      columns={[
        { key: "ma_phong", label: "Mã phòng", mono: true },
        { key: "suc_chua", label: "Sức chứa" },
      ]}
      fields={[
        { name: "ma_phong", label: "Mã phòng", required: true },
        { name: "suc_chua", label: "Sức chứa", type: "number", required: true },
      ]}
    />
  );
}
