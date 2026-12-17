## Files

Eleven foldable sections (the document types), each with its documents, a «N files» count and an «Add a file or a link» icon. A «N required missing» badge sits at the top. Search by document, its code, the file name or who uploaded it, and a «Filter» button with: main folder, document status, uploaded by, file type, uploaded from, uploaded to.

| Action | What happens | Role key |
|---|---|---|
| Add a file | A window with the drop box (up to the limit the administrator set; PDF, pictures, Word, Excel, PowerPoint, CSV) | `projects.files.upload` |
| Add a link | An «Or a link» field starting with `https://` (a file or a link is needed) | `projects.files.add_link` |
| View | A preview window inside the system | `projects.files.preview` |
| Download | Downloads the file | `projects.files.download` |
| Delete | Deletes the file or link after confirming; it can be restored from «Deleted items» | `projects.files.delete` |
| «Required» switch on a document's row | Makes it required for this project alone, or undoes it; the «required missing» count and the closing-folders condition follow it | `projects.files.required` |

A stage-list item linked to a document stays «locked» until a file or link exists under it, and deleting the last one puts it back to «waiting».
