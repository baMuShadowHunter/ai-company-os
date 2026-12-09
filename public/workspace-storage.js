export function emptyWorkspaceState(defaultPeople = []) {
  return { projects: [], tasks: [], people: defaultPeople, decisions: [], plans: [] };
}

function recoveryResult(defaultPeople, kind, raw, message) {
  return {
    state: emptyWorkspaceState(defaultPeople),
    recovery: { kind, raw, message },
  };
}

/**
 * Read browser-local workspace data without silently replacing damaged data.
 * Missing collections remain backward-compatible; malformed collections fail closed.
 */
export function readWorkspaceState(storage, key, defaultPeople = []) {
  let raw;
  try {
    raw = storage.getItem(key);
  } catch (error) {
    return recoveryResult(defaultPeople, "unavailable", null,
      error instanceof Error ? error.message : "Browser storage could not be read.");
  }

  if (raw === null) {
    return { state: emptyWorkspaceState(defaultPeople), recovery: null };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    return recoveryResult(defaultPeople, "malformed-json", raw,
      error instanceof Error ? error.message : "Saved workspace data is not valid JSON.");
  }

  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return recoveryResult(defaultPeople, "invalid-shape", raw,
      "Saved workspace data must be an object.");
  }

  for (const collection of ["projects", "tasks", "people", "decisions", "plans"]) {
    if (data[collection] !== undefined && !Array.isArray(data[collection])) {
      return recoveryResult(defaultPeople, "invalid-collection", raw,
        'The "' + collection + '" collection is not a valid array.');
    }
  }

  return {
    state: {
      projects: data.projects ?? [],
      tasks: data.tasks ?? [],
      people: data.people?.length ? data.people : defaultPeople,
      decisions: data.decisions ?? [],
      plans: data.plans ?? [],
    },
    recovery: null,
  };
}
