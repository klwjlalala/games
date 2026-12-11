export const SPACE_CONNECTIONS = [
  {
    id: 'coast-town',
    from: { spaceId: 'coast', portalId: 'to_town' },
    to: { spaceId: 'town', portalId: 'to_coast' },
    bidirectional: true,
    travelMinutes: 4,
    status: 'existing'
  },
  {
    id: 'town-inn-street',
    from: { spaceId: 'town', portalId: 'to_inn_street' },
    to: { spaceId: 'inn_street', portalId: 'to_town' },
    bidirectional: true,
    travelMinutes: 3,
    status: 'planned'
  },
  {
    id: 'town-old-pier',
    from: { spaceId: 'town', portalId: 'to_old_pier' },
    to: { spaceId: 'old_pier', portalId: 'to_town' },
    bidirectional: true,
    travelMinutes: 4,
    status: 'planned'
  },
  {
    id: 'town-windmill-hill',
    from: { spaceId: 'town', portalId: 'to_windmill_hill' },
    to: { spaceId: 'windmill_hill', portalId: 'to_town' },
    bidirectional: true,
    travelMinutes: 6,
    status: 'planned'
  },
  {
    id: 'inn-street-windmill-hill',
    from: { spaceId: 'inn_street', portalId: 'to_windmill_hill' },
    to: { spaceId: 'windmill_hill', portalId: 'to_inn_street' },
    bidirectional: true,
    travelMinutes: 5,
    status: 'planned'
  },
  {
    id: 'coast-old-pier',
    from: { spaceId: 'coast', portalId: 'to_old_pier' },
    to: { spaceId: 'old_pier', portalId: 'to_coast' },
    bidirectional: true,
    travelMinutes: 7,
    status: 'planned'
  }
];
