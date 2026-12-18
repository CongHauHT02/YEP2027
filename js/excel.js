/* ============================================================================
   FEPV YEP 2027 — OFFLINE EXCEL MANAGER (SheetJS Local)
   - Supports standard 5 columns + optional 6th column "Giới tính"
   - Accurate Vietnamese gender detection (middle + first name heuristics)
   - Sample template export, 180-manager demo generator, multi-sheet results export
   ============================================================================ */

(function (global) {
  'use strict';

  // Strong female first names (Tên chính)
  const FEMALE_FIRST_NAMES = new Set([
    'lan', 'hương', 'linh', 'vy', 'oanh', 'vân', 'thủy', 'trang', 'huyền',
    'nhung', 'mai', 'trâm', 'yến', 'quỳnh', 'nhi', 'hằng', 'ngân', 'thư',
    'dung', 'loan', 'hạnh', 'hiền', 'nga', 'tuyết', 'trinh', 'thảo', 'phương',
    'ngọc', 'diễm', 'bích', 'kiều', 'mỹ', 'thu', 'hồng', 'tâm', 'uyên',
    'chi', 'ly', 'hoa', 'như', 'châu', 'thúy', 'my', 'diệp', 'đào', 'liên',
    'nguyệt', 'phượng', 'tuyền', 'xuyến', 'ánh', 'lệ', 'nhàn', 'sương', 'thắm',
    'tiên', 'trúc', 'vỹ', 'ảo', 'cúc', 'hà', 'huệ', 'mến', 'nương', 'sen', 'thanh'
  ]);

  // Common female middle names (Tên đệm)
  const FEMALE_MIDDLE_NAMES = new Set([
    'thị', 'ngọc', 'thu', 'kim', 'mỹ', 'kiều', 'bích', 'diễm', 'hồng',
    'phương', 'thảo', 'thanh', 'tuyết', 'lệ', 'ái', 'lan', 'mai', 'quỳnh',
    'trúc', 'tố', 'yến', 'thúy', 'diệu', 'như', 'cẩm', 'hương', 'linh',
    'nhật', 'thiên', 'tường', 'vân', 'xuân', 'ánh', 'bảo', 'khánh', 'minh'
  ]);

  // Strong male middle/first names (to disambiguate unisex middle names like Minh, Khánh, Thanh, Bảo)
  const MALE_STRONG_FIRST = new Set([
    'quân', 'nam', 'hùng', 'dũng', 'kiên', 'cường', 'đạt', 'tùng', 'long',
    'phong', 'hải', 'sơn', 'trung', 'quang', 'tiến', 'vinh', 'hiếu', 'thịnh',
    'khoa', 'tài', 'toàn', 'phúc', 'trí', 'thành', 'đức', 'tuấn', 'hưng',
    'thắng', 'lộc', 'phát', 'nghĩa', 'nhân', 'tân', 'vũ', 'lâm', 'khang',
    'duy', 'huy', 'hoàng', 'khải', 'triết', 'bình', 'chiến', 'công', 'danh',
    'điền', 'giang', 'hiệp', 'hòa', 'kỳ', 'luân', 'mạnh', 'minh', 'nguyên',
    'phi', 'phú', 'quốc', 'sĩ', 'tâm', 'thái', 'thiện', 'thuận', 'tín', 'trọng',
    'trường', 'tú', 'văn', 'việt', 'vương', 'hậu', 'khánh', 'bảo', 'nhật'
  ]);

  const MALE_STRONG_MIDDLE = new Set([
    'văn', 'đức', 'hữu', 'quốc', 'công', 'mạnh', 'tuấn', 'hùng', 'dũng',
    'trung', 'kiên', 'cường', 'thành', 'đạt', 'tùng', 'long', 'tài', 'quang',
    'tiến', 'vinh', 'đình', 'trọng', 'thế', 'duy', 'huy', 'bá', 'đăng',
    'khắc', 'sĩ', 'tấn', 'trí', 'việt', 'xuân', 'hoàng', 'gia'
  ]);

  function parseExplicitGender(val) {
    if (val === undefined || val === null) return '';
    const raw = String(val).trim().toLowerCase();
    if (!raw) return '';
    const ascii = raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd');

    if (
      raw === 'nữ' || raw === '女' ||
      ascii === 'nu' || ascii === 'female' || ascii === 'f' || ascii === 'woman' || ascii === 'girl'
    ) {
      return 'female';
    }
    if (
      raw === 'nam' || raw === '男' ||
      ascii === 'nam' || ascii === 'male' || ascii === 'm' || ascii === 'man' || ascii === 'boy'
    ) {
      return 'male';
    }
    return '';
  }

  function guessGender(fullName) {
    const normalized = String(fullName || '').trim().toLowerCase();
    if (!normalized) return 'male';
    const parts = normalized.split(/\s+/);

    // 1. "Thị" anywhere in Vietnamese name is ~100% female
    if (parts.includes('thị')) return 'female';

    const last = parts[parts.length - 1] || '';
    const middles = parts.slice(1, -1); // all middle tokens
    const immediateMid = parts.length >= 3 ? parts[parts.length - 2] : '';

    // 2. Strong male middle name (Văn, Đức, Hữu, Quốc, Tuấn, Đình...) overrides ambiguous last names like "Anh" / "Thanh"
    if (middles.some((m) => MALE_STRONG_MIDDLE.has(m)) && !FEMALE_FIRST_NAMES.has(last)) {
      return 'male';
    }

    // 3. Unambiguous female first name (Lan, Hương, Linh, Vy, Trang, Thảo, Loan, Trinh...)
    if (FEMALE_FIRST_NAMES.has(last) && !MALE_STRONG_FIRST.has(last)) {
      return 'female';
    }

    // 4. Special handling for unisex first name "Anh" / "Khánh" / "Thanh" / "Hà" / "Châu"
    if (last === 'anh' || last === 'hà' || last === 'khánh' || last === 'châu' || last === 'thanh') {
      if (middles.some((m) => MALE_STRONG_MIDDLE.has(m))) return 'male';
      if (FEMALE_MIDDLE_NAMES.has(immediateMid)) return 'female';
    }

    // 5. Strong male first name (Quân, Nam, Hùng, Dũng, Kiên, Cường, Đạt...)
    if (MALE_STRONG_FIRST.has(last)) {
      return 'male';
    }

    // 6. Female middle name without strong male first name (e.g., Nguyễn Kim X, Lê Diễm X)
    const strongFemaleMiddle = new Set([
      'ngọc', 'thu', 'kim', 'mỹ', 'kiều', 'bích', 'diễm', 'hồng',
      'phương', 'thảo', 'tuyết', 'lệ', 'ái', 'lan', 'mai', 'quỳnh',
      'trúc', 'tố', 'yến', 'thúy', 'diệu', 'như', 'cẩm'
    ]);
    if (middles.some((m) => strongFemaleMiddle.has(m))) {
      return 'female';
    }

    return 'male';
  }

  function normalizeHeader(str) {
    return String(str || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
      .trim();
  }

  function sanitizeSheetName(name, usedNames) {
    let clean = String(name || 'Giai')
      .replace(/[\\/?*[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) clean = 'Giai';
    if (clean.length > 28) clean = clean.slice(0, 28).trim();
    let candidate = clean;
    let suffix = 2;
    while (usedNames.has(candidate.toLowerCase())) {
      candidate = `${clean.slice(0, 25)}_${suffix++}`;
    }
    usedNames.add(candidate.toLowerCase());
    return candidate;
  }

  const ExcelManager = {
    guessGender,
    parseExplicitGender,

    // Parse uploaded .xlsx / .xls / .csv (5 standard columns + optional 6th column "Giới tính")
    async importEmployeesFile(file) {
      if (typeof XLSX === 'undefined') {
        throw new Error('Thư viện SheetJS (libs/xlsx.full.min.js) chưa được nạp.');
      }

      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error('File Excel không có dữ liệu sheet nào.');
      }
      const sheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

      if (!rows || rows.length < 2) {
        throw new Error('File không có dòng dữ liệu nhân viên.');
      }

      // Auto-detect header row (within first 5 rows)
      let headerRowIdx = 0;
      let colMap = { empId: 0, fullName: 1, costCenter: 2, deptCn: 3, deptVi: 4, gender: -1 };

      for (let r = 0; r < Math.min(5, rows.length); r++) {
        const headers = rows[r].map(normalizeHeader);
        const foundId = headers.findIndex(
          (h) => h.includes('ma nhan vien') || h.includes('ma nv') || h === 'emp id' || h === 'id' || h.includes('工号')
        );
        const foundName = headers.findIndex(
          (h) => h.includes('ho ten') || h.includes('ho va ten') || h.includes('name') || h.includes('姓名')
        );
        if (foundId !== -1 && foundName !== -1) {
          headerRowIdx = r;
          const foundCC = headers.findIndex(
            (h) => h.includes('trung tam chi phi') || h.includes('chi phi') || h.includes('cost') || h.includes('成本')
          );
          const foundCn = headers.findIndex(
            (h) => h.includes('tieng trung') || h.includes('trung') || h.includes('中文') || h.includes('dept cn')
          );
          const foundVi = headers.findIndex(
            (h) => h.includes('tieng viet') || h.includes('viet') || h.includes('越文') || h.includes('dept vi')
          );
          const foundGender = headers.findIndex(
            (h) => h.includes('gioi tinh') || h === 'gender' || h === 'sex' || h.includes('性别')
          );
          colMap = {
            empId: foundId,
            fullName: foundName,
            costCenter: foundCC !== -1 ? foundCC : 2,
            deptCn: foundCn !== -1 ? foundCn : 3,
            deptVi: foundVi !== -1 ? foundVi : 4,
            gender: foundGender
          };
          break;
        }
      }

      const employees = [];
      const seenIds = new Set();
      let duplicates = 0;

      for (let i = headerRowIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const empId = String(row[colMap.empId] ?? '').trim();
        const fullName = String(row[colMap.fullName] ?? '').trim();
        if (!empId || !fullName) continue;

        const idKey = empId.toUpperCase();
        if (seenIds.has(idKey)) {
          duplicates++;
          continue;
        }
        seenIds.add(idKey);

        const explicitGender = colMap.gender !== -1 ? parseExplicitGender(row[colMap.gender]) : '';
        const gender = explicitGender || guessGender(fullName);

        employees.push({
          stt: employees.length + 1,
          empId,
          fullName,
          costCenter: String(row[colMap.costCenter] ?? '').trim() || 'FEPV',
          deptCn: String(row[colMap.deptCn] ?? '').trim() || '',
          deptVi: String(row[colMap.deptVi] ?? '').trim() || '',
          gender
        });
      }

      if (employees.length === 0) {
        throw new Error('Không đọc được nhân viên hợp lệ nào. Vui lòng kiểm tra đúng 5 cột chuẩn.');
      }

      return { employees, duplicates };
    },

    // Download Excel sample template (5 standard columns + optional 6th column Giới tính)
    downloadSampleExcel() {
      if (typeof XLSX === 'undefined') {
        throw new Error('Không tìm thấy thư viện SheetJS offline.');
      }
      const sampleData = [
        [
          'Mã nhân viên',
          'Họ tên',
          'Trung tâm chi phí',
          'Bộ phận (Tiếng Trung)',
          'Bộ phận (Tiếng Việt)',
          'Giới tính'
        ],
        ['FEPV000101', 'Nguyễn Minh Quân', 'CC-1101', 'POY生产部', 'Bộ phận Sản xuất POY', 'Nam'],
        ['FEPV000102', 'Trần Thị Thu Hương', 'CC-1205', '资讯部', 'Bộ phận Công nghệ Thông tin (IT)', 'Nữ'],
        ['FEPV000103', 'Lê Hoàng Nam', 'CC-1302', '品管部', 'Bộ phận Quản lý Chất lượng (QA)', 'Nam'],
        ['FEPV000104', 'Phạm Ngọc Lan Anh', 'CC-1401', '人资行政部', 'Bộ phận Nhân sự & Hành chính', 'Nữ'],
        ['FEPV000105', 'Vũ Đức Thành', 'CC-1508', '工务部', 'Bộ phận Kỹ thuật Cơ Điện', 'Nam']
      ];

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(sampleData);
      ws['!cols'] = [
        { wch: 16 },
        { wch: 26 },
        { wch: 20 },
        { wch: 24 },
        { wch: 34 },
        { wch: 12 }
      ];
      XLSX.utils.book_append_sheet(wb, ws, 'DanhSachNhanVien');
      XLSX.writeFile(wb, 'FEPV_YEP2027_Mau_DanhSach.xlsx');
    },

    // Generate 180 realistic FEPV managers with 100% name-matched gender
    generateDemoEmployees(count = 180) {
      const departments = [
        { cc: 'CC-1101', cn: 'POY生产部', vi: 'Bộ phận Sản xuất Sợi POY' },
        { cc: 'CC-1102', cn: 'DTY假捻部', vi: 'Bộ phận Sản xuất Sợi DTY' },
        { cc: 'CC-1105', cn: '聚合生产部', vi: 'Bộ phận Sản xuất Nhựa PET' },
        { cc: 'CC-1108', cn: '短纤生产部', vi: 'Bộ phận Sản xuất Xơ PSF' },
        { cc: 'CC-1201', cn: '品管部', vi: 'Bộ phận Quản lý Chất lượng (QA)' },
        { cc: 'CC-1204', cn: '研发技术部', vi: 'Bộ phận Nghiên cứu & Phát triển (R&D)' },
        { cc: 'CC-1301', cn: '工务机械部', vi: 'Bộ phận Kỹ thuật Cơ khí' },
        { cc: 'CC-1302', cn: '工务电机部', vi: 'Bộ phận Kỹ thuật Điện - Tự động hóa' },
        { cc: 'CC-1305', cn: '公用设施部', vi: 'Bộ phận Năng lượng & Tiện ích' },
        { cc: 'CC-1401', cn: '资讯部', vi: 'Bộ phận Công nghệ Thông tin (IT)' },
        { cc: 'CC-1501', cn: '人资行政部', vi: 'Bộ phận Nhân sự & Hành chính' },
        { cc: 'CC-1503', cn: '财务会计部', vi: 'Bộ phận Tài chính Kế toán' },
        { cc: 'CC-1601', cn: '资材采购部', vi: 'Bộ phận Thu mua & Cung ứng' },
        { cc: 'CC-1604', cn: '仓储物流部', vi: 'Bộ phận Kho vận & Logistics' },
        { cc: 'CC-1701', cn: '环安卫部', vi: 'Bộ phận An toàn & Môi trường (EHS)' },
        { cc: 'CC-1801', cn: '业务进出口部', vi: 'Bộ phận Kinh doanh & Xuất nhập khẩu' },
        { cc: 'CC-1901', cn: '总经理室', vi: 'Văn phòng Tổng Giám đốc (GMO)' }
      ];

      const lastNames = [
        'Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ',
        'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Đinh', 'Trương'
      ];
      const maleMids = ['Văn', 'Minh', 'Quốc', 'Hoàng', 'Đức', 'Thành', 'Hữu', 'Gia', 'Xuân', 'Tuấn'];
      const maleFirsts = [
        'Quân', 'Nam', 'Hùng', 'Dũng', 'Kiên', 'Cường', 'Đạt', 'Tùng', 'Long',
        'Phong', 'Hải', 'Sơn', 'Trung', 'Quang', 'Tiến', 'Vinh', 'Hiếu', 'Thịnh', 'Khoa',
        'Tài', 'Toàn', 'Phúc', 'Trí', 'Hưng', 'Khang', 'Lộc'
      ];
      const femaleMids = ['Thị', 'Ngọc', 'Thu', 'Kim', 'Phương', 'Mỹ', 'Kiều', 'Bích', 'Diễm', 'Hồng'];
      const femaleFirsts = [
        'Hương', 'Lan', 'Linh', 'Trang', 'Thảo', 'Hằng', 'Mai', 'Nhung', 'Huyền', 'Trâm',
        'Vy', 'Quỳnh', 'Hiền', 'Oanh', 'Yến', 'Ngân', 'Thủy', 'Dung', 'Hạnh', 'Vân', 'Nhi',
        'Loan', 'Nga', 'Tuyết', 'Trinh', 'Thư'
      ];

      const list = [];
      for (let i = 1; i <= count; i++) {
        const isFemale = i % 3 === 0;
        const ln = lastNames[(i * 7 + 3) % lastNames.length];
        const mn = isFemale
          ? femaleMids[(i * 5 + 1) % femaleMids.length]
          : maleMids[(i * 3 + 2) % maleMids.length];
        const fn = isFemale
          ? femaleFirsts[(i * 11 + 4) % femaleFirsts.length]
          : maleFirsts[(i * 13 + 5) % maleFirsts.length];
        const dept = departments[(i - 1) % departments.length];
        const empId = `FEPV${String(i).padStart(6, '0')}`;

        list.push({
          stt: i,
          empId,
          fullName: `${ln} ${mn} ${fn}`,
          costCenter: dept.cc,
          deptCn: dept.cn,
          deptVi: dept.vi,
          gender: isFemale ? 'female' : 'male'
        });
      }
      return list;
    },

    // Export winners grouped clearly by prize tier (Summary + 1 sheet per Prize)
    exportResultsExcel(prizes, winners) {
      if (typeof XLSX === 'undefined') {
        throw new Error('Không tìm thấy thư viện SheetJS offline.');
      }

      const activeWinners = winners.filter((w) => !w.absent);
      if (activeWinners.length === 0) {
        throw new Error('Chưa có kết quả trúng thưởng nào để xuất Excel.');
      }

      const wb = XLSX.utils.book_new();
      const headers = [
        'Hạng giải',
        'Phần thưởng',
        'Mã nhân viên',
        'Họ tên',
        'Trung tâm chi phí',
        'Bộ phận (Tiếng Trung)',
        'Bộ phận (Tiếng Việt)',
        'Thời gian trúng'
      ];

      const colWidths = [
        { wch: 28 },
        { wch: 28 },
        { wch: 15 },
        { wch: 24 },
        { wch: 18 },
        { wch: 22 },
        { wch: 34 },
        { wch: 22 }
      ];

      const sortedPrizes = [...prizes].sort((a, b) => (a.order || 0) - (b.order || 0));
      const summaryRows = [headers];
      const usedNames = new Set(['tong hop']);

      sortedPrizes.forEach((prize) => {
        const group = activeWinners.filter((w) => w.prizeId === prize.id);
        if (group.length === 0) return;

        const sheetRows = [headers];
        group.forEach((w) => {
          const row = [
            prize.name,
            prize.reward,
            w.employee.empId,
            w.employee.fullName,
            w.employee.costCenter || '',
            w.employee.deptCn || '',
            w.employee.deptVi || '',
            w.timestamp
          ];
          sheetRows.push(row);
          summaryRows.push(row);
        });

        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        ws['!cols'] = colWidths;
        const sheetName = sanitizeSheetName(prize.name, usedNames);
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      });

      const prizeIds = new Set(sortedPrizes.map((p) => p.id));
      const orphanWinners = activeWinners.filter((w) => !prizeIds.has(w.prizeId));
      if (orphanWinners.length > 0) {
        const sheetRows = [headers];
        orphanWinners.forEach((w) => {
          const row = [
            w.prizeName || 'Giải khác',
            w.prizeReward || '',
            w.employee.empId,
            w.employee.fullName,
            w.employee.costCenter || '',
            w.employee.deptCn || '',
            w.employee.deptVi || '',
            w.timestamp
          ];
          sheetRows.push(row);
          summaryRows.push(row);
        });
        const ws = XLSX.utils.aoa_to_sheet(sheetRows);
        ws['!cols'] = colWidths;
        XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName('Giai Khac', usedNames));
      }

      const summaryWs = XLSX.utils.aoa_to_sheet(summaryRows);
      summaryWs['!cols'] = colWidths;
      XLSX.utils.book_append_sheet(wb, summaryWs, 'Tong Hop');
      wb.SheetNames.pop();
      wb.SheetNames.unshift('Tong Hop');

      const now = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
      XLSX.writeFile(wb, `FEPV_YEP2027_KetQua_TrungThuong_${stamp}.xlsx`);
    }
  };

  global.ExcelManager = ExcelManager;
})(window);
