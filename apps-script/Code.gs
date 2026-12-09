var SPREADSHEET_ID = "1Z3VUa9GDxKViUj51VHy54s5HfAgjFT-zb7Z2nf-TqZk";
var OPENAI_MODEL = "gpt-6.2-sol";
var MAX_FILES = 10;
var MAX_FILE_BYTES = 12 * 1024 * 1024;
var MAX_TOTAL_BYTES = 20 * 1024 * 1024;
var ALLOWED_EXTENSIONS = ["pdf", "png", "jpg", "jpeg", "webp", "hwpx", "docx", "xlsx"];
var STUDENT_SUMMARY_SHEET_NAME = "학생별 참여현황";
var STUDENT_SUMMARY_VERSION = "2026-12-09-v3";

function doGet(e) {
  try {
    var action = String((e && e.parameter && e.parameter.action) || "health");
    var result;
    if (action === "list") result = { ok: true, programs: listPrograms_() };
    else if (action === "detail") result = Object.assign({ ok: true }, getProgramDetail_(Number(e.parameter.sheetId)));
    else if (action === "config") result = getConfigurationStatus_();
    else if (action === "start") result = startJob_();
    else if (action === "status") result = getJobStatus_(String(e.parameter.requestId || ""));
    else result = { ok: true, service: "school-event-sheet-apps-script" };
    return output_(result, e && e.parameter && e.parameter.callback);
  } catch (error) {
    return output_({ ok: false, error: errorMessage_(error) }, e && e.parameter && e.parameter.callback);
  }
}

function doPost(e) {
  var requestId = "";
  try {
    var raw = (e && e.parameter && e.parameter.payload) || (e && e.postData && e.postData.contents) || "";
    var payload = JSON.parse(raw);
    requestId = String(payload.requestId || "");
    if (!requestId) throw new Error("요청 번호가 없습니다.");
    setJobStatus_(requestId, { ok: true, status: "working", message: "문서에서 행사 정보와 학생 명단을 찾고 있습니다.", startedAt: Date.now() });
    var files = validateFiles_(payload.files || []);
    var event = analyzeFiles_(files);
    var result = createEventSheet_(event);
    setJobStatus_(requestId, { ok: true, status: "success", result: result });
    return output_({ ok: true, requestId: requestId });
  } catch (error) {
    if (requestId) setJobStatus_(requestId, { ok: false, status: "error", error: errorMessage_(error) });
    return output_({ ok: false, error: errorMessage_(error) });
  }
}

function output_(value, callback) {
  var json = JSON.stringify(value);
  var safeCallback = String(callback || "");
  if (/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(safeCallback)) {
    return ContentService.createTextOutput(safeCallback + "(" + json + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function setJobStatus_(requestId, value) {
  var previousRaw = PropertiesService.getScriptProperties().getProperty("job_" + requestId);
  var previous = previousRaw ? JSON.parse(previousRaw) : {};
  value.createdAt = value.createdAt || previous.createdAt || Date.now();
  value.updatedAt = Date.now();
  PropertiesService.getScriptProperties().setProperty("job_" + requestId, JSON.stringify(value));
}

function startJob_() {
  cleanupOldJobs_();
  var requestId = Utilities.getUuid();
  setJobStatus_(requestId, {
    ok: true,
    status: "accepted",
    message: "접수번호가 발급되었습니다. 파일 전송을 기다리고 있습니다."
  });
  return { ok: true, requestId: requestId };
}

function cleanupOldJobs_() {
  var properties = PropertiesService.getScriptProperties();
  var all = properties.getProperties();
  var cutoff = Date.now() - 24 * 60 * 60 * 1000;
  Object.keys(all).forEach(function(key) {
    if (key.indexOf("job_") !== 0) return;
    try {
      var job = JSON.parse(all[key]);
      if (Number(job.updatedAt || job.createdAt || 0) < cutoff) properties.deleteProperty(key);
    } catch (error) {
      properties.deleteProperty(key);
    }
  });
}

function getConfigurationStatus_() {
  var apiKey = String(PropertiesService.getScriptProperties().getProperty("OPENAI_API_KEY") || "").trim();
  if (!apiKey || apiKey === "OPENAI_API_KEY") {
    return { ok: true, openAiKeyConfigured: Boolean(apiKey), openAiKeyValid: false };
  }
  var cache = CacheService.getScriptCache();
  var cached = cache.get("openai_key_valid");
  if (cached) {
    return { ok: true, openAiKeyConfigured: true, openAiKeyValid: cached === "true" };
  }
  var response = UrlFetchApp.fetch("https://api.openai.com/v1/models", {
    method: "get",
    headers: { Authorization: "Bearer " + apiKey },
    muteHttpExceptions: true
  });
  var valid = response.getResponseCode() >= 200 && response.getResponseCode() < 300;
  cache.put("openai_key_valid", String(valid), 300);
  return {
    ok: true,
    openAiKeyConfigured: true,
    openAiKeyValid: valid
  };
}

function getJobStatus_(requestId) {
  if (!requestId) return { ok: false, status: "error", error: "요청 번호가 없습니다." };
  var value = PropertiesService.getScriptProperties().getProperty("job_" + requestId);
  if (!value) return { ok: false, status: "error", error: "해당 접수번호를 찾지 못했습니다. 파일을 다시 올려 주세요." };
  var job = JSON.parse(value);
  var elapsed = Date.now() - Number(job.updatedAt || job.createdAt || Date.now());
  if (job.status === "accepted" && elapsed > 2 * 60 * 1000) {
    return { ok: false, status: "error", error: "접수 후 2분 안에 파일 전송이 완료되지 않았습니다. 인터넷 연결을 확인하고 다시 올려 주세요." };
  }
  if (job.status === "working" && elapsed > 7 * 60 * 1000) {
    return { ok: false, status: "error", error: "문서 분석이 7분을 초과하여 중단된 것으로 판단됩니다. 등록된 프로그램 목록을 확인한 뒤 결과가 없으면 다시 올려 주세요." };
  }
  return job;
}

function validateFiles_(files) {
  if (!files.length) throw new Error("업로드할 파일을 선택해 주세요.");
  if (files.length > MAX_FILES) throw new Error("파일은 최대 10개까지 올릴 수 있습니다.");
  var total = 0;
  return files.map(function(file) {
    var name = String(file.name || "");
    var extension = fileExtension_(name);
    var size = Number(file.size || 0);
    if (ALLOWED_EXTENSIONS.indexOf(extension) < 0) throw new Error(name + ": 지원하지 않는 파일 형식입니다.");
    if (size > MAX_FILE_BYTES) throw new Error(name + ": Apps Script 버전에서는 파일 하나가 12MB를 넘을 수 없습니다.");
    total += size;
    if (total > MAX_TOTAL_BYTES) throw new Error("전체 파일 크기는 20MB를 넘을 수 없습니다.");
    return { name: name, type: String(file.type || mimeFor_(name)), size: size, data: String(file.data || "") };
  });
}

function analyzeFiles_(files) {
  var apiKey = PropertiesService.getScriptProperties().getProperty("OPENAI_API_KEY");
  if (!apiKey) throw new Error("Apps Script의 OPENAI_API_KEY가 설정되지 않았습니다.");
  var currentYear = new Date().getFullYear();
  var content = [{
    type: "input_text",
    text: [
      "첨부된 파일들은 모두 하나의 학교 행사에 관한 자료다.",
      "기준 공문, 별첨, 학생 명단을 자동으로 구분하고 서로 보완해서 한 행사 데이터로 정리하라.",
      "연도가 생략된 날짜는 " + currentYear + "년으로 해석하라.",
      "확인되는 자료만 기록하고 근거 없는 정보는 빈 문자열로 둔다.",
      "당일 행사는 eventEnd를 반드시 빈 문자열로 둔다.",
      "담당자가 여러 명이면 contacts 배열에 문서 순서대로 각각 넣는다.",
      "장소가 여러 곳이면 문서에서 가장 먼저 나오는 장소만 쓰고 뒤에 ' 외'를 붙인다.",
      "purpose와 notes는 핵심만 짧은 개조식으로 작성하고 각 줄을 '• '로 시작한다.",
      "날짜와 활동 내용의 조합마다 별도 groups 항목을 만든다. 날짜가 같아도 활동이 다르면 합치지 않는다.",
      "학생은 학반번호 또는 이름 중 하나만 확인되어도 포함하고 없는 값은 빈 문자열로 둔다.",
      "학반번호는 가능한 경우 4자리 문자열로 분리한다.",
      "같은 학생이 서로 다른 날짜나 활동에 있으면 각 groups에 모두 남긴다.",
      "공문과 명단에 기록된 순서와 구분을 유지한다.",
      "tabDate는 행사 시작일을 YYYYMMDD로 작성한다.",
      "shortProgramName은 탭 이름에 쓸 핵심 프로그램명만 짧게 작성한다."
    ].join("\n")
  }];

  files.forEach(function(file) {
    var extension = fileExtension_(file.name);
    var mime = mimeFor_(file.name, file.type);
    if (["png", "jpg", "jpeg", "webp"].indexOf(extension) >= 0) {
      content.push({ type: "input_image", image_url: "data:" + mime + ";base64," + file.data, detail: "high" });
      content.push({ type: "input_text", text: "앞 이미지의 파일명: " + file.name });
    } else if (extension === "hwpx") {
      appendHwpxContent_(content, file);
    } else {
      var inputFile = { type: "input_file", filename: file.name, file_data: "data:" + mime + ";base64," + file.data };
      if (extension === "pdf") inputFile.detail = "high";
      content.push(inputFile);
    }
  });

  var requestBody = {
    model: OPENAI_MODEL,
    store: false,
    input: [{ role: "user", content: content }],
    text: { format: { type: "json_schema", name: "school_event_record", strict: true, schema: eventJsonSchema_() } }
  };
  var response = UrlFetchApp.fetch("https://api.openai.com/v1/responses", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + apiKey },
    payload: JSON.stringify(requestBody),
    muteHttpExceptions: true
  });
  var code = response.getResponseCode();
  var body = response.getContentText();
  if (code === 401) throw new Error("OpenAI API 키 인증에 실패했습니다(401). Apps Script의 OPENAI_API_KEY에 실제 새 키가 저장됐는지 확인해 주세요.");
  if (code === 429) throw new Error("OpenAI API 사용 한도 또는 결제 한도를 확인해 주세요(429).");
  if (code < 200 || code >= 300) throw new Error("OpenAI 분석 요청에 실패했습니다 (HTTP " + code + "). 잠시 뒤 다시 시도해 주세요.");
  var json = JSON.parse(body);
  var outputText = json.output_text || extractOutputText_(json.output || []);
  if (!outputText) throw new Error("GPT가 분석 결과를 반환하지 않았습니다.");
  var event = JSON.parse(outputText);
  event.location = summarizeLocation_(event.location || "");
  event.purpose = toBulletStyle_(event.purpose || "");
  event.notes = toBulletStyle_(event.notes || "");
  event.groups = (event.groups || []).map(function(group) {
    group.students = (group.students || []).filter(function(student) {
      return String(student.classNumber || "").trim() || String(student.name || "").trim();
    });
    return group;
  }).filter(function(group) {
    return String(group.date || "").trim() || String(group.activity || "").trim() || group.students.length;
  });
  return event;
}

function appendHwpxContent_(content, file) {
  var blob = Utilities.newBlob(Utilities.base64Decode(file.data), "application/zip", file.name);
  var entries = Utilities.unzip(blob);
  var sections = entries.filter(function(entry) {
    return /(^|\/)Contents\/section\d+\.xml$/i.test(entry.getName());
  }).sort(function(a, b) { return a.getName().localeCompare(b.getName(), undefined, { numeric: true }); });
  var text = sections.map(function(section) { return xmlToText_(section.getDataAsString("UTF-8")); }).join("\n\n").slice(0, 160000);
  content.push({ type: "input_text", text: "HWPX 파일명: " + file.name + "\n\n[추출된 문서 텍스트]\n" + text });
  entries.filter(function(entry) {
    return /(^|\/)BinData\/.*\.(png|jpe?g|webp)$/i.test(entry.getName());
  }).slice(0, 12).forEach(function(image) {
    content.push({
      type: "input_image",
      image_url: "data:" + mimeFor_(image.getName()) + ";base64," + Utilities.base64Encode(image.getBytes()),
      detail: "high"
    });
  });
}

function extractOutputText_(output) {
  for (var i = 0; i < output.length; i += 1) {
    var items = output[i].content || [];
    for (var j = 0; j < items.length; j += 1) if (items[j].type === "output_text") return items[j].text;
  }
  return "";
}

function createEventSheet_(event) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = null;
  try {
    var title = uniqueTabName_(buildBaseTabName_(event.tabDate, event.shortProgramName, event.eventName), spreadsheet.getSheets().map(function(item) { return item.getName(); }));
    sheet = spreadsheet.insertSheet(title);
    sheet.setHiddenGridlines(true);
    var placements = buildRosterPlacements_(event.groups || []);
    var lastRow = Math.max.apply(null, [8].concat(placements.map(function(item) { return item.startRow + item.height - 1; })));

    [[1,2,10],[2,2,3],[2,5,2],[2,7,5],[3,2,2],[3,4,2],[3,6,2],[3,8,2],[3,10,2],[4,1,2],[4,3,9],[5,1,2],[5,3,9],[6,2,10]].forEach(function(merge) {
      sheet.getRange(merge[0], merge[1], 1, merge[2]).merge();
    });
    placements.forEach(function(item) { sheet.getRange(item.startRow, item.startColumn + 1, 1, 2).merge(); });

    var cells = [
      ["A1", "행사명"], ["B1", event.eventName || ""],
      ["A2", "행사 시작 일시"], ["B2", event.eventStart || ""], ["E2", "행사 종료 일시"], ["G2", event.eventEnd || ""],
      ["A3", "장소"], ["B3", event.location || ""], ["D3", "담당 부서"], ["F3", event.department || ""], ["H3", "담당자"], ["J3", (event.contacts || []).join(", ")],
      ["A4", "행사 목적/주요 내용"], ["C4", event.purpose || ""],
      ["A5", "관련 공문 번호"], ["C5", event.documentNumber || ""],
      ["A6", "비고"], ["B6", event.notes || ""]
    ];
    cells.forEach(function(item) { sheet.getRange(item[0]).setValue(item[1]); });

    placements.forEach(function(item) {
      var heading = [item.group.date, item.group.activity].filter(Boolean).join(" / ") || "참여학생 명단";
      var column = item.startColumn + 1;
      sheet.getRange(item.startRow, column).setValue(heading);
      sheet.getRange(item.startRow + 1, column, 1, 2).setValues([["학반번호", "이름"]]);
      if (item.group.students.length) {
        sheet.getRange(item.startRow + 2, column, item.group.students.length, 2).setValues(item.group.students.map(function(student) {
          return [String(student.classNumber || ""), String(student.name || "")];
        }));
      }
    });

    formatSheet_(sheet, placements, lastRow);
    writeEventSheetGuide_(sheet);
    SpreadsheetApp.flush();
    rebuildStudentParticipationSummary_(spreadsheet);
    PropertiesService.getScriptProperties().setProperty("STUDENT_SUMMARY_VERSION", STUDENT_SUMMARY_VERSION);
    SpreadsheetApp.flush();
    return {
      ok: true,
      tabName: title,
      spreadsheetUrl: "https://docs.google.com/spreadsheets/d/" + SPREADSHEET_ID + "/edit#gid=" + sheet.getSheetId(),
      sheetId: sheet.getSheetId(),
      groupCount: (event.groups || []).length,
      studentCount: (event.groups || []).reduce(function(sum, group) { return sum + group.students.length; }, 0)
    };
  } catch (error) {
    if (sheet) spreadsheet.deleteSheet(sheet);
    throw error;
  } finally {
    lock.releaseLock();
  }
}

function formatSheet_(sheet, placements, lastRow) {
  var borderColor = "#B8C7D1";
  var base = sheet.getRange(1, 1, lastRow, 11).setFontFamily("Noto Sans KR").setFontSize(10).setVerticalAlignment("middle").setWrap(true);
  var labels = ["A1","A2","E2:F2","A3","D3:E3","H3:I3","A4:B4","A5:B5","A6"];
  labels.forEach(function(a1) {
    sheet.getRange(a1).setBackground("#1A3B59").setFontColor("#FFFFFF").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true,true,true,true,true,true,borderColor,SpreadsheetApp.BorderStyle.SOLID);
  });
  var values = ["B1:K1","B2:D2","G2:K2","B3:C3","F3:G3","J3:K3","C4:K4","C5:K5","B6:K6"];
  values.forEach(function(a1) {
    sheet.getRange(a1).setBackground("#FAFCFF").setBorder(true,true,true,true,true,true,borderColor,SpreadsheetApp.BorderStyle.SOLID);
  });
  placements.forEach(function(item) {
    var column = item.startColumn + 1;
    sheet.getRange(item.startRow, column, 1, 2).setBackground("#296B91").setFontColor("#FFFFFF").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true,true,true,true,true,true,borderColor,SpreadsheetApp.BorderStyle.SOLID);
    sheet.getRange(item.startRow + 1, column, 1, 2).setBackground("#E6EFF6").setFontWeight("bold").setHorizontalAlignment("center").setBorder(true,true,true,true,true,true,borderColor,SpreadsheetApp.BorderStyle.SOLID);
    if (item.group.students.length) sheet.getRange(item.startRow + 2, column, item.group.students.length, 2).setHorizontalAlignment("center").setBorder(true,true,true,true,true,true,borderColor,SpreadsheetApp.BorderStyle.SOLID);
  });
  [145,115,24,145,115,24,145,115,24,145,115].forEach(function(width, index) { sheet.setColumnWidth(index + 1, width); });
  sheet.setRowHeights(1, 6, 38);
}

function listPrograms_() {
  var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureStudentParticipationSummary_(spreadsheet);
  return spreadsheet.getSheets().filter(function(sheet) {
    return isEventSheet_(sheet);
  }).reverse().map(function(sheet) {
    return { sheetId: sheet.getSheetId(), tabName: sheet.getName() };
  });
}

function ensureStudentParticipationSummary_(spreadsheet) {
  var properties = PropertiesService.getScriptProperties();
  if (spreadsheet.getSheetByName(STUDENT_SUMMARY_SHEET_NAME) && properties.getProperty("STUDENT_SUMMARY_VERSION") === STUDENT_SUMMARY_VERSION) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (!spreadsheet.getSheetByName(STUDENT_SUMMARY_SHEET_NAME) || properties.getProperty("STUDENT_SUMMARY_VERSION") !== STUDENT_SUMMARY_VERSION) {
      spreadsheet.getSheets().filter(isEventSheet_).forEach(writeEventSheetGuide_);
      rebuildStudentParticipationSummary_(spreadsheet);
      properties.setProperty("STUDENT_SUMMARY_VERSION", STUDENT_SUMMARY_VERSION);
      SpreadsheetApp.flush();
    }
  } finally {
    lock.releaseLock();
  }
}

function rebuildStudentParticipationSummary_(spreadsheet) {
  var roster = readMasterRosterFromSummary_(spreadsheet);
  var eventSheets = spreadsheet.getSheets().filter(isEventSheet_);
  var events = eventSheets.map(function(sheet) {
    return { tabName: sheet.getName(), groups: readEventGroupsFromSheet_(sheet) };
  });
  var rows = buildStudentParticipationRows_(roster, events);
  var sheet = spreadsheet.getSheetByName(STUDENT_SUMMARY_SHEET_NAME) || spreadsheet.insertSheet(STUDENT_SUMMARY_SHEET_NAME, 0);
  var lastRow = rows.length + 4;
  var lastColumn = events.length + 4;

  if (sheet.getFilter()) sheet.getFilter().remove();
  sheet.getBandings().forEach(function(banding) { banding.remove(); });
  sheet.getRange(1, 1, sheet.getMaxRows(), sheet.getMaxColumns()).breakApart();
  sheet.clear();
  if (sheet.getMaxRows() < lastRow) sheet.insertRowsAfter(sheet.getMaxRows(), lastRow - sheet.getMaxRows());
  if (sheet.getMaxColumns() < lastColumn) sheet.insertColumnsAfter(sheet.getMaxColumns(), lastColumn - sheet.getMaxColumns());

  sheet.getRange(1, 1).setValue("학생별 행사 참여 현황");
  sheet.getRange(2, 1).setValue("전교생 재학생 명단 기준 " + roster.length + "명 · 학반번호 우선 대조 · 이름만 있는 경우 동명이인이 아닐 때 대조");
  sheet.getRange(3, 1).setValue("사용 안내: A:B는 기준 학생 명단, C:D는 누적 참여 횟수, E열부터는 행사별 날짜·활동입니다. 행사 자료가 등록될 때 자동 갱신됩니다.");
  var headers = ["학반번호", "이름", "참여 행사 수", "참여 활동 수"].concat(events.map(function(event) { return event.tabName; }));
  sheet.getRange(4, 1, 1, lastColumn).setValues([headers]);
  if (rows.length) sheet.getRange(5, 1, rows.length, lastColumn).setValues(rows);

  formatStudentParticipationSummary_(sheet, rows.length, lastColumn);
  spreadsheet.setActiveSheet(sheet);
  spreadsheet.moveActiveSheet(1);
}

function readMasterRosterFromSummary_(spreadsheet) {
  var sheet = spreadsheet.getSheetByName(STUDENT_SUMMARY_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 5) {
    throw new Error("학생별 참여현황 탭에 기준 학생 명단이 없습니다. 관리자에게 전교생 명단 등록을 요청해 주세요.");
  }
  var values = sheet.getRange(5, 1, sheet.getLastRow() - 4, 2).getDisplayValues();
  var roster = values.map(function(row) {
    return [normalizeClassNumber_(row[0]), String(row[1] || "").trim()];
  }).filter(function(student) {
    return /^\d{4}$/.test(student[0]) && student[1];
  });
  if (!roster.length) throw new Error("학생별 참여현황 탭에서 유효한 학반번호와 이름을 찾지 못했습니다.");
  return roster;
}

function formatStudentParticipationSummary_(sheet, studentCount, lastColumn) {
  var totalRows = studentCount + 4;
  var borderColor = "#D7E0E7";
  sheet.setHiddenGridlines(true);
  sheet.setFrozenRows(4);
  sheet.setFrozenColumns(2);
  sheet.setTabColor("#1A3B59");
  sheet.getRange(1, 1, totalRows, lastColumn).setFontFamily("Noto Sans KR").setFontSize(10).setVerticalAlignment("middle");
  sheet.getRange(1, 1, 1, lastColumn).setFontSize(14).setFontWeight("bold").setFontColor("#1A3B59");
  sheet.getRange(2, 1, 2, lastColumn).setFontColor("#5B6B78").setFontSize(9);
  sheet.getRange(4, 1, 1, lastColumn).setBackground("#1A3B59").setFontColor("#FFFFFF").setFontWeight("bold").setHorizontalAlignment("center").setWrap(true).setBorder(false, false, true, false, false, false, borderColor, SpreadsheetApp.BorderStyle.SOLID);
  if (studentCount) {
    sheet.getRange(5, 1, studentCount, 4).setHorizontalAlignment("center").setBorder(false, false, true, false, false, false, borderColor, SpreadsheetApp.BorderStyle.SOLID);
    if (lastColumn > 4) {
      var eventRange = sheet.getRange(5, 5, studentCount, lastColumn - 4).setHorizontalAlignment("left").setWrap(true).setBorder(false, false, true, false, false, false, borderColor, SpreadsheetApp.BorderStyle.SOLID);
      var rules = sheet.getConditionalFormatRules().filter(function(rule) {
        return rule.getRanges().every(function(range) { return range.getSheet().getSheetId() !== sheet.getSheetId(); });
      });
      rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied("=E5<>\"\"").setBackground("#EAF3F8").setRanges([eventRange]).build());
      sheet.setConditionalFormatRules(rules);
    } else {
      sheet.setConditionalFormatRules([]);
    }
    sheet.setRowHeights(5, studentCount, 38);
    sheet.getRange(4, 1, studentCount + 1, lastColumn).createFilter();
  }
  sheet.setColumnWidth(1, 90);
  sheet.setColumnWidth(2, 100);
  sheet.setColumnWidth(3, 90);
  sheet.setColumnWidth(4, 90);
  for (var column = 5; column <= lastColumn; column += 1) sheet.setColumnWidth(column, 190);
  sheet.setRowHeight(1, 32);
  sheet.setRowHeight(2, 24);
  sheet.setRowHeight(3, 22);
  sheet.setRowHeight(4, 42);
}

function writeEventSheetGuide_(sheet) {
  var range = sheet.getRange("A7:K7");
  range.breakApart().merge();
  range.setValue("정리 안내: 1~6행은 행사 기본정보, 9행부터는 날짜·활동별 참여학생 명단입니다. 학생별 누적 현황은 첫 번째 탭에서 확인하세요.")
    .setBackground("#EAF3F8")
    .setFontColor("#1A3B59")
    .setFontFamily("Noto Sans KR")
    .setFontSize(9)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setVerticalAlignment("middle")
    .setWrap(true)
    .setBorder(true, true, true, true, false, false, "#B8C7D1", SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(7, 34);
}

function buildStudentParticipationRows_(roster, events) {
  var byNumber = {};
  var byName = {};
  roster.forEach(function(student, index) {
    byNumber[normalizeClassNumber_(student[0])] = index;
    var nameKey = normalizeStudentName_(student[1]);
    if (!byName[nameKey]) byName[nameKey] = [];
    byName[nameKey].push(index);
  });
  var history = roster.map(function() {
    return events.map(function() { return []; });
  });

  events.forEach(function(event, eventIndex) {
    event.groups.forEach(function(group) {
      group.students.forEach(function(student) {
        var classNumber = normalizeClassNumber_(student.classNumber);
        var studentIndex = Object.prototype.hasOwnProperty.call(byNumber, classNumber) ? byNumber[classNumber] : null;
        if (studentIndex === null) {
          var candidates = byName[normalizeStudentName_(student.name)] || [];
          if (candidates.length === 1) studentIndex = candidates[0];
        }
        if (studentIndex === null) return;
        if (history[studentIndex][eventIndex].indexOf(group.heading) < 0) history[studentIndex][eventIndex].push(group.heading);
      });
    });
  });

  return roster.map(function(student, index) {
    var eventCells = history[index].map(function(headings) { return headings.join("\n"); });
    var eventCount = history[index].filter(function(headings) { return headings.length > 0; }).length;
    var activityCount = history[index].reduce(function(sum, headings) { return sum + headings.length; }, 0);
    return [String(student[0]), String(student[1]), eventCount, activityCount].concat(eventCells);
  });
}

function readEventGroupsFromSheet_(sheet) {
  var rowCount = Math.max(8, Math.min(1000, sheet.getLastRow()));
  var rows = sheet.getRange(1, 1, rowCount, 11).getDisplayValues();
  function value(row, column) { return String((rows[row - 1] && rows[row - 1][column]) || ""); }
  var groups = [];
  for (var row = 9; row <= rows.length; row += 1) {
    [0, 3, 6, 9].forEach(function(column) {
      var heading = value(row, column).trim();
      if (!heading || value(row + 1, column).trim() !== "학반번호" || value(row + 1, column + 1).trim() !== "이름") return;
      var students = [];
      for (var studentRow = row + 2; studentRow <= rows.length; studentRow += 1) {
        var classNumber = value(studentRow, column).trim();
        var name = value(studentRow, column + 1).trim();
        if (!classNumber && !name) break;
        students.push({ classNumber: classNumber, name: name });
      }
      groups.push({ heading: heading, students: students });
    });
  }
  return groups;
}

function isEventSheet_(sheet) {
  if (!sheet || sheet.getName() === STUDENT_SUMMARY_SHEET_NAME || sheet.getName() === "시트1") return false;
  return sheet.getRange("A1").getDisplayValue().trim() === "행사명" && sheet.getRange("A2").getDisplayValue().trim() === "행사 시작 일시";
}

function normalizeClassNumber_(value) {
  var digits = String(value || "").replace(/\D/g, "");
  return digits.length > 0 && digits.length < 4 ? ("0000" + digits).slice(-4) : digits;
}

function normalizeStudentName_(value) {
  return String(value || "").replace(/\s+/g, "").toLowerCase();
}

function getProgramDetail_(sheetId) {
  if (!isFinite(sheetId)) throw new Error("잘못된 프로그램 번호입니다.");
  var spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = spreadsheet.getSheets().filter(function(item) { return item.getSheetId() === sheetId; })[0];
  if (!sheet || !isEventSheet_(sheet)) throw new Error("프로그램 탭을 찾을 수 없습니다.");
  var rowCount = Math.max(8, Math.min(500, sheet.getLastRow()));
  var rows = sheet.getRange(1, 1, rowCount, 11).getDisplayValues();
  function value(row, column) { return String((rows[row - 1] && rows[row - 1][column]) || ""); }
  var groups = readEventGroupsFromSheet_(sheet);
  return {
    sheetId: sheetId, tabName: sheet.getName(), eventName: value(1,1), eventStart: value(2,1), eventEnd: value(2,6),
    location: value(3,1), department: value(3,5), contacts: value(3,9), purpose: value(4,2),
    documentNumber: value(5,2), notes: value(6,1), groups: groups
  };
}

function buildRosterPlacements_(groups) {
  var placements = [];
  var row = 9;
  for (var index = 0; index < groups.length; index += 4) {
    var batch = groups.slice(index, index + 4);
    var heights = batch.map(function(group) { return Math.max(2, group.students.length + 2); });
    batch.forEach(function(group, batchIndex) {
      placements.push({ group: group, startRow: row, startColumn: batchIndex * 3, height: heights[batchIndex] });
    });
    row += Math.max.apply(null, heights) + 2;
  }
  return placements;
}

function buildBaseTabName_(tabDate, shortProgramName, eventName) {
  var date = /^\d{8}$/.test(String(tabDate || "")) ? String(tabDate) : "날짜미상";
  var program = sanitizeProgramName_(shortProgramName || eventName).replace(/\s/g, "");
  return (date + "_" + program).slice(0, 90);
}

function sanitizeProgramName_(value) {
  return String(value || "").replace(/[\\\/:*?\[\]]/g, " ").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim() || "행사";
}

function uniqueTabName_(base, existing) {
  if (existing.indexOf(base) < 0) return base;
  var counter = 2;
  while (existing.indexOf(base + " (" + counter + ")") >= 0) counter += 1;
  return base.slice(0, 94 - String(counter).length) + " (" + counter + ")";
}

function summarizeLocation_(value) {
  var parts = String(value || "").split(/\s*(?:\r?\n|;|\/|\s+및\s+)\s*/).map(function(part) { return part.trim(); }).filter(Boolean);
  if (parts.length <= 1) return (parts[0] || "").replace(/\s+/g, " ");
  var first = parts[0].replace(/\s+외(?:\s+\d+곳)?$/, "").trim();
  return first ? first + " 외" : "";
}

function toBulletStyle_(value) {
  return String(value || "").split(/\r?\n/).map(function(line) {
    return line.replace(/^\s*[-*•·]+\s*/, "").trim();
  }).filter(Boolean).map(function(item) { return "• " + item; }).join("\n");
}

function xmlToText_(xml) {
  return String(xml || "").replace(/<\/[^>]*?(?:tr|p|section)>/gi, "\n").replace(/<\/[^>]*?(?:tc|cell)>/gi, "\t").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\r/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function fileExtension_(name) { return String(name || "").split(".").pop().toLowerCase(); }

function mimeFor_(name, fallback) {
  var map = { pdf:"application/pdf", png:"image/png", jpg:"image/jpeg", jpeg:"image/jpeg", webp:"image/webp", docx:"application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
  return map[fileExtension_(name)] || fallback || "application/octet-stream";
}

function errorMessage_(error) { return error && error.message ? String(error.message) : String(error || "알 수 없는 오류"); }

function eventJsonSchema_() {
  return {
    type: "object", additionalProperties: false,
    required: ["eventName","shortProgramName","tabDate","eventStart","eventEnd","location","department","contacts","purpose","documentNumber","notes","groups"],
    properties: {
      eventName:{type:"string"}, shortProgramName:{type:"string"}, tabDate:{type:"string"}, eventStart:{type:"string"}, eventEnd:{type:"string"},
      location:{type:"string"}, department:{type:"string"}, contacts:{type:"array",items:{type:"string"}}, purpose:{type:"string"}, documentNumber:{type:"string"}, notes:{type:"string"},
      groups:{type:"array",items:{type:"object",additionalProperties:false,required:["date","activity","students"],properties:{
        date:{type:"string"}, activity:{type:"string"}, students:{type:"array",items:{type:"object",additionalProperties:false,required:["classNumber","name"],properties:{classNumber:{type:"string"},name:{type:"string"}}}}
      }}}
    }
  };
}
