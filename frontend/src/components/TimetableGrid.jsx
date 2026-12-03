const THU_LABELS = { 2: "Thứ 2", 3: "Thứ 3", 4: "Thứ 4", 5: "Thứ 5", 6: "Thứ 6", 7: "Thứ 7", 8: "Chủ nhật" };
const CAC_THU_TAT_CA = [2, 3, 4, 5, 6, 7, 8];
const CAC_THU_NGAY_THUONG = [2, 3, 4, 5, 6];

const CAC_CA = [
  { ma: 1, ten: "Ca 1", gio: "07:00 - 09:15" },
  { ma: 2, ten: "Ca 2", gio: "09:30 - 11:45" },
  { ma: 3, ten: "Ca 3", gio: "13:00 - 15:15" },
  { ma: 4, ten: "Ca 4", gio: "15:30 - 17:45" },
];

const BANG_MAU = ["#e0eadf", "#e8e9d8", "#dfe8f1", "#f0e3d9", "#e9e1ef", "#dcebe8"];
function mauTheoMon(maMon) {
  const text = String(maMon || "mon-hoc");
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = text.charCodeAt(i) + ((hash << 5) - hash);
  return BANG_MAU[Math.abs(hash) % BANG_MAU.length];
}

export default function TimetableGrid({ ketQua, thongDiepRong, weekdaysOnly = false }) {
  const cacThu = weekdaysOnly ? CAC_THU_NGAY_THUONG : CAC_THU_TAT_CA;
  if (!ketQua) {
    return (
      <div className="tt-empty-state">
        {thongDiepRong || "Chưa có dữ liệu để hiển thị."}
      </div>
    );
  }
  const cacLop = Object.entries(ketQua).map(([maMon, lop]) => ({ maMon, ...lop }));

  return (
    <div className={"timetable-grid" + (weekdaysOnly ? " timetable-grid-weekdays" : "")} style={{ gridTemplateColumns: `112px repeat(${cacThu.length}, minmax(0, 1fr))` }}>
      <div className="tt-cell tt-head"></div>
      {cacThu.map((thu) => (
        <div key={thu} className="tt-cell tt-head">{THU_LABELS[thu]}</div>
      ))}

      {CAC_CA.map((ca) => (
        <div key={ca.ma} style={{ display: "contents" }}>
          <div className="tt-cell tt-ca-label">
            <span className="ten-ca">{ca.ten}</span>
            <span className="gio-ca">{ca.gio}</span>
          </div>
          {cacThu.map((thu) => {
            const lopTrongO = cacLop.filter((lop) => lop.thu === thu && lop.ca === ca.ma);
            const biTrungCa = lopTrongO.length > 1;
            return (
              <div
                key={thu}
                className={"tt-cell" + (biTrungCa ? " tt-conflict-cell" : "")}
                title={biTrungCa ? `Cảnh báo: có ${lopTrongO.length} lớp cùng thứ và ca này.` : undefined}
              >
                {biTrungCa && <span className="tt-conflict-label">⚠ {lopTrongO.length} lớp trùng ca</span>}
                {lopTrongO.map((lop, index) => (
                  <div
                    key={`${lop.ma_lop || lop.maMon || lop.ten_mon || "lop"}-${lop.id || index}`}
                    className={"tt-block" + (lop.da_huy ? " cancelled" : "")}
                    style={{ background: lop.da_huy ? "#747b74" : mauTheoMon(lop.ma_mon || lop.maMon || lop.ten_mon || lop.ma_lop) }}
                    title={`${lop.ten_mon || lop.maMon || "Môn học"} · ${lop.ma_lop}${lop.da_huy ? " · LỚP ĐÃ HỦY" : ""}`}
                  >
                    <span className="mon">{lop.ten_mon || lop.maMon || "Môn học"}</span>
                    <span className="code">{lop.ma_lop}</span>
                    {lop.da_huy && <span className="tt-cancelled-label">LỚP ĐÃ HỦY</span>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
