# Independent OOXML parser verifies the actual browser-downloaded files.
from pathlib import Path
from zipfile import ZipFile
import json
from openpyxl import load_workbook
root=Path("release-evidence/ui/print-deployment/direct-export")
cases=json.loads((root/"report.json").read_text())
assert len(cases)==4
for case in cases:
    path=root/(case["name"]+".xlsx")
    with ZipFile(path) as z:
        assert z.testzip() is None
        assert not any("externalLink" in name for name in z.namelist())
    wb=load_workbook(path,read_only=True,data_only=False)
    assert wb.sheetnames==["Matches","Participants"]
    roster=list(wb["Participants"].values)
    matches=list(wb["Matches"].values)
    assert len(roster)==case["n"]+1
    assert len(matches)>1
    assert all(cell.data_type!="f" for sheet in wb for row in sheet for cell in row)
    if case["blank"]:
        assert all(r[1] in ("",None) for r in roster[1:])
        assert all(all(v in ("",None) for v in r[3:8]) for r in matches[1:])
    else:
        assert roster[1][1]=="=SECRET_FORMULA(1)"
        assert roster[2][1]=="中文 Team & <2>"
        if case["n"]==2:
            assert matches[1][5:7]==(2,1)
    wb.close()
    print("Independent XLSX readback",case["name"],"PASS")
