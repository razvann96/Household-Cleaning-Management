// Runs after requireMember, which puts the household in res.locals (SEC-5).
export function requireRole(role) {
  return (req, res, next) => {
    if (res.locals.household?.members?.[req.user.uid]?.role !== role) {
      return res
        .status(403)
        .json({ error: `Only the household ${role} can do this` });
    }
    next();
  };
}
