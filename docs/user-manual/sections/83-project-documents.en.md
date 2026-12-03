## Document types

The types of documents uploaded inside every project, in eleven main sections, with the required ones marked. The code (such as 3.4) is made by the system.

![Document types](../images/en/39-project-documents.png)

### Who sees it

- **View permission:** `project_documents.view`. Everyone who holds it sees the list of types and the details of each.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Add a document type | Adds a type in a main section with a name that is never repeated inside it | `project_documents.create` |
| Edit | Changes the name, the description and whether it is required (the section does not change) | `project_documents.update` |
| Delete | A type that projects use is not deleted | `project_documents.delete` |
| Export | Exports the list | `project_documents.export` |
| Import | Adds types from a file (the section from a list) | `project_documents.import` |

Search by name, description, section or code; filters: the section and whether it is required.

### How to

**Add a document type:** click **Add document type**, choose the main section, type the document's name and say whether it is required, then **Save**; its new code shows in the message.
