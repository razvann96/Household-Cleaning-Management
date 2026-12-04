import { Router } from "express";

export const CATALOG_KEY_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_CATALOG_KEY_LENGTH = 64;

// Fixed paths, so an unknown kind falls through to the 404 handler.
const LIST_ROUTES = Object.freeze({
  "/room-types": "roomTypes",
  "/appliances": "appliances",
  "/actions": "actions",
  "/chores": "chores",
});

// Public: the catalog holds no user or household data; auth-api may revisit this.
export function createCatalogRouter({ catalogStore }) {
  const router = Router();

  for (const [path, kind] of Object.entries(LIST_ROUTES)) {
    router.get(path, async (req, res) => {
      res.json(await catalogStore.listItems(kind));
    });
  }

  router.get("/templates", async (req, res) => {
    res.json(await catalogStore.listTemplateSummaries());
  });

  router.get("/templates/:templateId", async (req, res) => {
    const { templateId } = req.params;
    // Allow-list before the read: Express decodes %2F, and doc("a/b") would read another path (SEC-9).
    const template = isCatalogKey(templateId)
      ? await catalogStore.getTemplate(templateId)
      : null;
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    res.json(template);
  });

  return router;
}

function isCatalogKey(value) {
  return (
    value.length <= MAX_CATALOG_KEY_LENGTH && CATALOG_KEY_PATTERN.test(value)
  );
}
