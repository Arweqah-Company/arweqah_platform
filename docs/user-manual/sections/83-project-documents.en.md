## Document types

The types of documents uploaded inside every project, in eleven main sections, with the required ones marked. The code (like 3.4) is made by the system.

![Document types](../images/en/39-project-documents.png)

### Who sees it

- **View permission:** `project_documents.view`. Everyone who holds it sees the list of types and each type's details.
- No platform admin mode is needed.

### What you can do

| Action | What happens | Permission |
|---|---|---|
| Add document type | Adds a type in a main section with a name never repeated inside it | `project_documents.create` |
| Edit | Changes the name, the description and whether it is required (the section does not change) | `project_documents.update` |
| Delete | Deletes the type after confirmation; a type used by projects is not deleted | `project_documents.delete` |
| Export | Exports the list | `project_documents.export` |
| Import | Adds types from a file (the section from a list) | `project_documents.import` |

Above the table are section chips: «All» then the eleven sections, each chip with the count of its types, and section names show without numbers. The table shows 14 rows, then «Show more» and a «Showing N of M» line. The search is «Search by name or description» (it also covers the section and the code), and beside it «Filter» narrows by the required flag.

### Fields

| Field | What it is for |
|---|---|
| Main section | The section the type belongs to (section 00 is preselected; it does not change after saving) |
| Document name (sub-section) | A name never repeated inside the section, e.g. Project charter |
| Description | An explanation, several lines |
| Required | Says the document is required in the project |

Under the fields a note says the code is made automatically (the section + the next serial number in the chosen section).

### Workflow

1. Click **Add document type**, fill the fields then **Save**; the message «Document type added with code …» shows the new code.
2. An edit shows «Document type saved».
3. Delete asks for confirmation: «Confirm deletion / “Name” will be deleted. This cannot be undone.» then «Document type deleted».

### Business rules

- The name is never repeated inside one section.
- The code is made by the system and is not typed.
- A type used by projects is not deleted.
- Whether a type is required shows in the table («Required» / «Optional»).

### Tips

- Click a section chip to narrow the list before you search.
- Use «Show more» to see the rest of the types.
