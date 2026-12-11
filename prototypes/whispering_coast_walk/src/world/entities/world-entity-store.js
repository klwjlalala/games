export function createWorldEntityStore() {
  const entities = new Map();

  function validateEntity(entity) {
    if (!entity || typeof entity.id !== 'string' || !entity.id || typeof entity.entityType !== 'string' || !entity.entityType) {
      throw new Error('World entities require a stable id and entity type.');
    }
  }

  function register(entity) {
    validateEntity(entity);
    if (entities.has(entity.id)) throw new Error('Duplicate world entity id: ' + entity.id);
    entities.set(entity.id, entity);
    return entity;
  }

  function replace(predicate, nextEntities) {
    const retained = [...entities.values()].filter(entity => !predicate(entity));
    const next = [...nextEntities];
    const ids = new Set(retained.map(entity => entity.id));
    for (const entity of next) {
      validateEntity(entity);
      if (ids.has(entity.id)) throw new Error('Duplicate world entity id: ' + entity.id);
      ids.add(entity.id);
    }

    entities.clear();
    for (const entity of retained) entities.set(entity.id, entity);
    for (const entity of next) entities.set(entity.id, entity);
  }

  return {
    get(id) {
      return entities.get(id) || null;
    },
    list(predicate = () => true) {
      return [...entities.values()].filter(predicate);
    },
    register,
    remove(id) {
      return entities.delete(id);
    },
    replace
  };
}
