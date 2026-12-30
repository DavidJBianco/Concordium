import Foundation
import PDFKit

// Invoked privately by the companion on a validated path. Send only the
// requested text to the caller. PDF page numbers start at one.
struct Request: Decodable {
    let path: String
    let action: String
    let pages: [Int]?
    let query: String?
    let startPage: Int?
}

func respond(_ object: [String: Any]) -> Never {
    guard let data = try? JSONSerialization.data(withJSONObject: object) else { exit(1) }
    FileHandle.standardOutput.write(data)
    exit(0)
}

let request = try JSONDecoder().decode(Request.self, from: FileHandle.standardInput.readDataToEndOfFile())
guard let document = PDFDocument(url: URL(fileURLWithPath: request.path)) else {
    respond(["error": "Cannot open this PDF. Check that the file is a valid local PDF."])
}
guard !document.isLocked && document.allowsCopying else {
    respond(["error": "The PDF is locked or does not permit text extraction."])
}
let count = document.pageCount
var result: [String: Any] = ["pageCount": count]
if let title = document.documentAttributes?[PDFDocumentAttribute.titleAttribute] as? String {
    result["title"] = String(title.prefix(512))
}
if request.action == "metadata" { respond(result) }
let first = request.startPage ?? 1
guard first >= 1 && first <= count else { respond(["error": "Page is outside the PDF (1–\(count))."]) }
let pages = request.pages ?? Array(first...min(count, first + 99))
var entries: [[String: Any]] = []
var noText: [Int] = []
for number in pages {
    guard number >= 1 && number <= count else { respond(["error": "Page is outside the PDF (1–\(count))."]) }
    autoreleasepool {
        let page = document.page(at: number - 1)
        let text = (page?.string ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        var entry: [String: Any] = ["page": number, "label": page?.label ?? String(number)]
        if text.isEmpty {
            noText.append(number)
        } else if let query = request.query {
            if let match = text.range(of: query, options: [.caseInsensitive, .diacriticInsensitive]) {
                let start = text.index(match.lowerBound, offsetBy: -120, limitedBy: text.startIndex) ?? text.startIndex
                entry["excerpt"] = String(text[start...].prefix(400))
                entries.append(entry)
            }
        } else {
            entry["text"] = String(text.prefix(16000))
            entry["truncated"] = text.count > 16000
            entries.append(entry)
        }
    }
}
result["pages"] = entries
if request.action == "search", let last = pages.last, last < count { result["nextPage"] = last + 1 }
if !noText.isEmpty {
    result["pagesWithoutText"] = noText
    result["notice"] = "These pages may be blank or require OCR. Missing text cannot rule out a match."
}
respond(result)
