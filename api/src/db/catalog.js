import { buildTemplateDocument } from "../catalog/templates.js";
import { getDb } from "./firestore.js";

// The prefix keeps a future collection-group query on households' "chores" away from the library.
const COLLECTIONS = Object.freeze({
  roomTypes: "catalogRoomTypes",
  appliances: "catalogAppliances",
  actions: "catalogActions",
  chores: "catalogChores",
  templates: "catalogTemplates",
});

const LIST_KINDS = ["roomTypes", "appliances", "actions", "chores"];

// getDb runs inside each method, not here, so an app without a project ID still starts (D20).
export function createCatalogStore(projectId) {
  const collection = (kind) => getDb(projectId).collection(COLLECTIONS[kind]);
  return {
    // Document-ID order, Firestore's default; the web app sorts by translated name where needed.
    async listItems(kind) {
      return toRecords(await collection(kind).get());
    },
    async listTemplateSummaries() {
      return toRecords(await collection("templates").select("roomTypes").get());
    },
    async getTemplate(templateId) {
      const snapshot = await collection("templates").doc(templateId).get();
      return snapshot.exists ? toRecord(snapshot) : null;
    },
    // async, so a missing project ID rejects instead of throwing.
    async write(catalog) {
      return writeCatalog(getDb(projectId), catalog);
    },
  };
}

// Full sets, without merge or timestamps: a second run leaves the same documents as the first.
async function writeCatalog(db, catalog) {
  // One batch: 91 writes today, against Firestore's limit of 500 per batch.
  const batch = db.batch();
  for (const kind of LIST_KINDS) {
    for (const { id, ...fields } of catalog[kind]) {
      batch.set(db.collection(COLLECTIONS[kind]).doc(id), fields);
    }
  }
  for (const template of catalog.templates) {
    batch.set(
      db.collection(COLLECTIONS.templates).doc(template.id),
      buildTemplateDocument(catalog, template),
    );
  }
  await batch.commit();
  return Object.fromEntries(
    Object.keys(COLLECTIONS).map((kind) => [kind, catalog[kind].length]),
  );
}

function toRecords(querySnapshot) {
  return querySnapshot.docs.map(toRecord);
}

function toRecord(snapshot) {
  return { id: snapshot.id, ...snapshot.data() };
}
