## Stakeholders

The owner party's people in this project: name, e-mail and phone. The e-mail is their sign-in to the owner link and cannot repeat in the project. Table or cards, search by name, e-mail or phone, a «Link access» filter (has access / no access / access withdrawn) and export.

| Action | What happens | Role key |
|---|---|---|
| Stakeholder | Adds a person | `projects.stake.create` |
| Edit | Changes their details | `projects.stake.edit` |
| Delete | Deletes them after confirming (can be restored) | `projects.stake.delete` |
| Grant access to the link | Makes a password **shown once**, kept only as a hash | `projects.stake.grant` |
| Regenerate the password | A new one; the old stops working | `projects.stake.regen` |
| Withdraw access | Withdraws this person's access only | `projects.stake.revoke` |
| Import | Fills the list from a file (name and e-mail required), row by row, refusing a repeated e-mail | `projects.stake.import` |
| Export | Exports the list | `projects.stake.export` |

«Send an invitation» (needs `projects.psettings.client_email`) opens the invitation window for that person: it gives them a new password at the moment of sending. After five wrong passwords on the owner link the person is locked for 15 minutes and the row shows «Locked for now»; a person with the grant key (`projects.stake.grant`) can open the lock earlier with the «Open the lock» icon. Granting a new password or withdrawing access signs the person out everywhere.
