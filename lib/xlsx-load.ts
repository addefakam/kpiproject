// exceljs workbook kasaa (chart/suuraa) qabu yeroo dubbisu ni dogoggora; dura drawing hunda baasna (daataan hin tuqamu).
import ExcelJS from "exceljs";
import JSZip from "jszip";

export async function loadWorkbook(file: Buffer | ArrayBuffer | Uint8Array): Promise<ExcelJS.Workbook> {
  const zip = await JSZip.loadAsync(file);
  let changed = false;
  for (const name of Object.keys(zip.files)) {
    if (/^xl\/(drawings|charts|media)\//.test(name)) { zip.remove(name); changed = true; continue; }
    if (/^xl\/worksheets\/sheet[^/]*\.xml$/.test(name)) {
      const x = await zip.file(name)!.async("string");
      const y = x.replace(/<drawing\b[^>]*\/>/g, "").replace(/<legacyDrawing\b[^>]*\/>/g, "");
      if (x !== y) { zip.file(name, y); changed = true; }
    }
    if (/^xl\/worksheets\/_rels\/.*\.rels$/.test(name)) {
      const x = await zip.file(name)!.async("string");
      const y = x.replace(/<Relationship\b[^>]*Target="[^"]*(drawings|charts|media)\/[^"]*"[^>]*\/>/g, "");
      if (x !== y) { zip.file(name, y); changed = true; }
    }
  }
  if (changed) {
    const ct = zip.file("[Content_Types].xml");
    if (ct) zip.file("[Content_Types].xml", (await ct.async("string")).replace(/<Override\b[^>]*PartName="\/xl\/(drawings|charts|media)\/[^"]*"[^>]*\/>/g, ""));
  }
  const buf = changed ? await zip.generateAsync({ type: "nodebuffer" }) : Buffer.from(file as ArrayBuffer);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as any);
  return wb;
}
