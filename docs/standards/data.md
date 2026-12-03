# Data standards

Scope: persistence in Cloud Firestore. Rule IDs (`DATA-<n>`) are cited in plans, critiques and reviews. The rules come from the PWCC course: [Google Cloud Firestore](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/firebase/cloud-firestore) and [CRUD operations](https://mihai-gheorghe.gitbook.io/pwcc-suport-curs/firebase/operatii-crud).

## DATA-1. All persistence goes through the storage module

Routes and business logic call storage functions, grouped by collection; they never call Firestore directly. Seed scripts and tests use the same functions.

## DATA-2. Storage functions are asynchronous and return plain objects

Every storage function returns a promise. Records are plain objects with a string `id`; Firestore Timestamps become ISO 8601 strings before they leave the API (`API-8`).

## DATA-3. Documents follow the screens, not tables

A document holds what is shown together, even if some data repeats (denormalization); relations are kept with IDs plus the copied fields the screens need. Values that change often, such as counters per member, are map fields updated with `FieldValue.increment()`. No collection per relation and no SQL-style joins: a screen needs one read or one query.

```javascript
// households/{householdId}/chores/{choreId}
{
  title: "Descale the kettle",
  room: { id: "kitchen-1", name: "Kitchen" }, // a copy, so the chore list needs no second read
  recurrence: { type: "elastic", everyDays: 30 },
}
```

## DATA-4. Firestore through one module

One module initializes the Admin SDK once and exports the database; the rest of the app imports it. Credentials come from `GOOGLE_APPLICATION_CREDENTIALS`; the emulator is selected with `FIRESTORE_EMULATOR_HOST`.

## DATA-5. Check-then-write runs as one operation

A rule like "an invitation is used only once" is checked and written in the same operation: a Firestore transaction (`db.runTransaction()`). Otherwise two simultaneous requests can both pass the check.

## DATA-6. Updates change only the given fields

A partial update changes the fields received and keeps the others; updating a record that does not exist is an error (404 in the API).

## DATA-7. Seed and test data are separate from real data

Generated data (seed scripts, test fixtures) goes to the emulator or to a separate Firebase project and is never mixed with real data.

## DATA-8. Copies change together

When a copied field changes, the API updates every copy in the same batch: renaming a room updates `room.name` in its chores (`where("room.id", "==", roomId)` and `db.batch()`). Deleting a document that others still reference either fails with 409 or deletes them too; the choice for each entity is recorded in `docs/ARCHITECTURE.md`.

## DATA-9. Dates and time zones

Dates are stored as Firestore Timestamps. Due dates and daily plans are computed in the household's time zone (`timezone`, for example `Europe/Bucharest`), so recurrences survive the changes to and from summer time.
