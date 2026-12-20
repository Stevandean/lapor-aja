import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";

// Infrastruktur render PDF bersama untuk ekspor evaluasi kinerja (Cabang 4b)
// dan PDF surat resmi. Sebelumnya memakai Playwright (HTML -> PDF lewat
// Chromium), tapi itu tidak bisa jalan di Hostinger Business Web Hosting:
// tidak ada browser/library sistem dan proses Node.js dimatikan saat idle.
// Sekarang pakai pdf-lib — JavaScript murni, tanpa binary native, dan memakai
// 14 font standar PDF (Helvetica/Times) sehingga tidak butuh file font.
//
// Konsekuensinya tata letak disusun manual lewat builder di bawah (teks
// ber-word-wrap, tabel, kotak statistik, banner), bukan dari HTML/CSS.

const MM = 72 / 25.4;
const A4 = { width: 595.28, height: 841.89 };

// Margin bawaan mengikuti setelan `page.pdf()` versi Playwright sebelumnya.
const BASE_MARGIN = { top: 16 * MM, bottom: 16 * MM, left: 14 * MM, right: 14 * MM };

export type PdfFontFamily = "sans" | "serif";
type FontWeight = "regular" | "bold";
type TextAlign = "left" | "center" | "right";

export type PdfTextOptions = {
  size?: number;
  weight?: FontWeight;
  color?: string;
  align?: TextAlign;
  lineHeight?: number;
  underline?: boolean;
  // Kotak teks relatif terhadap margin kiri; bawaan selebar area konten.
  indent?: number;
  width?: number;
};

export type PdfTableColumn = {
  header: string;
  // Porsi lebar kolom terhadap lebar tabel (total semua kolom = 1).
  width: number;
  align?: TextAlign;
};

const FONT_FILES: Record<PdfFontFamily, Record<FontWeight, StandardFonts>> = {
  sans: { regular: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold },
  serif: { regular: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold },
};

function hexToRgb(hex: string): RGB {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? [...value].map((c) => c + c).join("") : value;
  const num = Number.parseInt(full, 16);

  return rgb(((num >> 16) & 255) / 255, ((num >> 8) & 255) / 255, (num & 255) / 255);
}

export class PdfBuilder {
  private page: PDFPage;
  private y: number;
  private readonly charset: Set<number>;

  private constructor(
    private readonly doc: PDFDocument,
    private readonly fonts: Record<FontWeight, PDFFont>,
    private readonly margin: typeof BASE_MARGIN
  ) {
    this.charset = new Set(fonts.regular.getCharacterSet());
    this.page = this.doc.addPage([A4.width, A4.height]);
    this.y = A4.height - margin.top;
  }

  // `padding` ditambahkan di atas margin bawaan — padanan `padding` pada
  // <body> di template HTML lama.
  static async create({
    title,
    family = "sans",
    padding = 0,
  }: {
    title: string;
    family?: PdfFontFamily;
    padding?: number;
  }) {
    const doc = await PDFDocument.create();
    doc.setTitle(title);
    doc.setCreator("Lapor Aja");
    doc.setProducer("Lapor Aja");

    const [regular, bold] = await Promise.all([
      doc.embedFont(FONT_FILES[family].regular),
      doc.embedFont(FONT_FILES[family].bold),
    ]);

    return new PdfBuilder(doc, { regular, bold }, {
      top: BASE_MARGIN.top + padding,
      bottom: BASE_MARGIN.bottom + padding,
      left: BASE_MARGIN.left + padding,
      right: BASE_MARGIN.right + padding,
    });
  }

  get contentWidth() {
    return A4.width - this.margin.left - this.margin.right;
  }

  moveDown(points: number) {
    this.y -= points;
  }

  // Pindah ke halaman baru kalau sisa ruang tidak cukup untuk `height`.
  ensureSpace(height: number) {
    if (this.y - height < this.margin.bottom) {
      this.newPage();
    }
  }

  private newPage() {
    this.page = this.doc.addPage([A4.width, A4.height]);
    this.y = A4.height - this.margin.top;
  }

  text(value: string, options: PdfTextOptions = {}) {
    const size = options.size ?? 10;
    const font = this.fonts[options.weight ?? "regular"];
    const lineHeight = size * (options.lineHeight ?? 1.4);
    const indent = options.indent ?? 0;
    const width = options.width ?? this.contentWidth - indent;
    const color = hexToRgb(options.color ?? "#111827");

    for (const line of this.wrap(value, font, size, width)) {
      this.ensureSpace(lineHeight);
      this.drawLine(line, {
        font,
        size,
        color,
        x: this.margin.left + indent,
        top: this.y,
        width,
        lineHeight,
        align: options.align ?? "left",
        underline: options.underline,
      });
      this.y -= lineHeight;
    }
  }

  rule({ thickness = 0.75, color = "#e5e7eb" }: { thickness?: number; color?: string } = {}) {
    this.ensureSpace(thickness);
    this.page.drawLine({
      start: { x: this.margin.left, y: this.y },
      end: { x: this.margin.left + this.contentWidth, y: this.y },
      thickness,
      color: hexToRgb(color),
    });
    this.y -= thickness;
  }

  // Baris "Label : nilai" dengan kolom label lebar tetap (kop surat).
  fieldRows(rows: [string, string][], { labelWidth = 75, size = 10 } = {}) {
    for (const [label, value] of rows) {
      const lineHeight = size * 1.5;

      this.ensureSpace(lineHeight);
      this.drawLine(label, {
        font: this.fonts.regular,
        size,
        color: hexToRgb("#0f172a"),
        x: this.margin.left,
        top: this.y,
        width: labelWidth,
        lineHeight,
        align: "left",
      });
      this.text(`: ${value}`, { size, indent: labelWidth, color: "#0f172a", lineHeight: 1.5 });
    }
  }

  statBoxes(items: { label: string; value: string }[], { gap = 9, padding = 9 } = {}) {
    const boxWidth = (this.contentWidth - gap * (items.length - 1)) / items.length;
    const innerWidth = boxWidth - padding * 2;
    const label = { size: 8.25, lineHeight: 8.25 * 1.3 };
    const value = { size: 13.5, lineHeight: 13.5 * 1.25 };

    const laidOut = items.map((item) => ({
      labelLines: this.wrap(item.label, this.fonts.regular, label.size, innerWidth),
      valueLines: this.wrap(item.value, this.fonts.bold, value.size, innerWidth),
    }));
    const contentHeight = Math.max(
      ...laidOut.map(
        (box) => box.labelLines.length * label.lineHeight + 3 + box.valueLines.length * value.lineHeight
      )
    );
    const boxHeight = contentHeight + padding * 2;

    this.ensureSpace(boxHeight);

    laidOut.forEach((box, index) => {
      const x = this.margin.left + index * (boxWidth + gap);
      this.roundedRect(x, this.y, boxWidth, boxHeight, { border: "#e5e7eb" });

      let top = this.y - padding;
      for (const line of box.labelLines) {
        this.drawLine(line, {
          font: this.fonts.regular,
          size: label.size,
          color: hexToRgb("#6b7280"),
          x: x + padding,
          top,
          width: innerWidth,
          lineHeight: label.lineHeight,
          align: "left",
        });
        top -= label.lineHeight;
      }
      top -= 3;
      for (const line of box.valueLines) {
        this.drawLine(line, {
          font: this.fonts.bold,
          size: value.size,
          color: hexToRgb("#111827"),
          x: x + padding,
          top,
          width: innerWidth,
          lineHeight: value.lineHeight,
          align: "left",
        });
        top -= value.lineHeight;
      }
    });

    this.y -= boxHeight;
  }

  table(columns: PdfTableColumn[], rows: string[][], { size = 9, padX = 7.5, padY = 4.5 } = {}) {
    const lineHeight = size * 1.35;
    const widths = columns.map((column) => column.width * this.contentWidth);

    const layoutRow = (cells: string[], header: boolean) => {
      const font = header ? this.fonts.bold : this.fonts.regular;
      const wrapped = cells.map((cell, i) => this.wrap(cell, font, size, widths[i] - padX * 2));
      const height = Math.max(...wrapped.map((lines) => lines.length)) * lineHeight + padY * 2;

      return { font, wrapped, height, header };
    };

    const drawRow = ({ font, wrapped, height, header }: ReturnType<typeof layoutRow>) => {
      let x = this.margin.left;

      wrapped.forEach((lines, i) => {
        this.page.drawRectangle({
          x,
          y: this.y - height,
          width: widths[i],
          height,
          color: header ? hexToRgb("#f9fafb") : undefined,
          borderColor: hexToRgb("#e5e7eb"),
          borderWidth: 0.75,
        });

        lines.forEach((line, lineIndex) => {
          this.drawLine(line, {
            font,
            size,
            color: hexToRgb("#111827"),
            x: x + padX,
            top: this.y - padY - lineIndex * lineHeight,
            width: widths[i] - padX * 2,
            lineHeight,
            align: columns[i].align ?? "left",
          });
        });

        x += widths[i];
      });

      this.y -= height;
    };

    const header = layoutRow(columns.map((column) => column.header), true);
    const body = rows.map((row) => layoutRow(row, false));

    // Header jangan tertinggal sendirian di dasar halaman.
    this.ensureSpace(header.height + (body[0]?.height ?? 0));
    drawRow(header);

    for (const row of body) {
      // Baris tidak muat: pindah halaman dan ulangi header tabel.
      if (this.y - row.height < this.margin.bottom) {
        this.newPage();
        drawRow(header);
      }
      drawRow(row);
    }
  }

  banner(value: string, { background, color, size = 8.25, padX = 10.5, padY = 7.5 }: {
    background: string;
    color: string;
    size?: number;
    padX?: number;
    padY?: number;
  }) {
    const lineHeight = size * 1.4;
    const lines = this.wrap(value, this.fonts.regular, size, this.contentWidth - padX * 2);
    const height = lines.length * lineHeight + padY * 2;

    this.ensureSpace(height);
    this.roundedRect(this.margin.left, this.y, this.contentWidth, height, { fill: background });

    lines.forEach((line, index) => {
      this.drawLine(line, {
        font: this.fonts.regular,
        size,
        color: hexToRgb(color),
        x: this.margin.left + padX,
        top: this.y - padY - index * lineHeight,
        width: this.contentWidth - padX * 2,
        lineHeight,
        align: "left",
      });
    });

    this.y -= height;
  }

  async save() {
    return this.doc.save();
  }

  // Font standar PDF hanya mendukung WinAnsi (Latin). Karakter di luar itu
  // akan membuat pdf-lib melempar error: emoji dari isi laporan warga
  // dibuang, huruf beraksen diturunkan ke huruf dasarnya, sisanya jadi "?".
  private sanitize(value: string) {
    let result = "";

    for (const char of value.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, "    ")) {
      const code = char.codePointAt(0)!;

      if (char === "\n" || this.charset.has(code)) {
        result += char;
        continue;
      }

      if (/\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️/u.test(char)) {
        result = result.endsWith(" ") ? result.slice(0, -1) : result;
        continue;
      }

      const base = char.normalize("NFD").replace(/\p{M}/gu, "");
      result += base && [...base].every((c) => this.charset.has(c.codePointAt(0)!)) ? base : "?";
    }

    return result;
  }

  private wrap(value: string, font: PDFFont, size: number, maxWidth: number) {
    const lines: string[] = [];

    for (const paragraph of this.sanitize(value).split("\n")) {
      let current = "";

      for (const word of paragraph.split(" ")) {
        const candidate = current ? `${current} ${word}` : word;

        if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
          current = candidate;
          continue;
        }

        if (current) {
          lines.push(current);
        }

        // Kata yang lebih panjang dari satu baris dipotong per karakter.
        current = "";
        for (const char of word) {
          if (current && font.widthOfTextAtSize(current + char, size) > maxWidth) {
            lines.push(current);
            current = "";
          }
          current += char;
        }
      }

      lines.push(current);
    }

    return lines;
  }

  private drawLine(
    line: string,
    {
      font,
      size,
      color,
      x,
      top,
      width,
      lineHeight,
      align,
      underline,
    }: {
      font: PDFFont;
      size: number;
      color: RGB;
      x: number;
      top: number;
      width: number;
      lineHeight: number;
      align: TextAlign;
      underline?: boolean;
    }
  ) {
    if (!line) {
      return;
    }

    const textWidth = font.widthOfTextAtSize(line, size);
    const offset = align === "center" ? (width - textWidth) / 2 : align === "right" ? width - textWidth : 0;
    const fullHeight = font.heightAtSize(size);
    const ascent = font.heightAtSize(size, { descender: false });
    const baseline = top - (lineHeight - fullHeight) / 2 - ascent;

    this.page.drawText(line, { x: x + offset, y: baseline, size, font, color });

    if (underline) {
      this.page.drawLine({
        start: { x: x + offset, y: baseline - size * 0.12 },
        end: { x: x + offset + textWidth, y: baseline - size * 0.12 },
        thickness: size * 0.06,
        color,
      });
    }
  }

  // `top` adalah sisi atas kotak (koordinat PDF, y ke atas).
  private roundedRect(
    x: number,
    top: number,
    width: number,
    height: number,
    { fill, border, radius = 6 }: { fill?: string; border?: string; radius?: number }
  ) {
    const r = Math.min(radius, width / 2, height / 2);
    // drawSvgPath memakai koordinat SVG (y ke bawah) dengan titik asal (x, top).
    const path = [
      `M ${r} 0`,
      `H ${width - r}`,
      `Q ${width} 0 ${width} ${r}`,
      `V ${height - r}`,
      `Q ${width} ${height} ${width - r} ${height}`,
      `H ${r}`,
      `Q 0 ${height} 0 ${height - r}`,
      `V ${r}`,
      `Q 0 0 ${r} 0`,
      "Z",
    ].join(" ");

    this.page.drawSvgPath(path, {
      x,
      y: top,
      color: fill ? hexToRgb(fill) : undefined,
      borderColor: border ? hexToRgb(border) : undefined,
      borderWidth: border ? 0.75 : 0,
    });
  }
}
