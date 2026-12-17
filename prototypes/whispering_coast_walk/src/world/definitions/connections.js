// Map waypoints follow the painted trails in from-to order, in normalized image coordinates.
export const SPACE_CONNECTIONS = [
  {
    id: 'coast-town',
    from: { spaceId: 'coast', portalId: 'to_town' },
    to: { spaceId: 'town', portalId: 'to_coast' },
    mapWaypoints: [[0.266, 0.713], [0.290, 0.687], [0.322, 0.626], [0.374, 0.602], [0.423, 0.570]],
    bidirectional: true,
    travelMinutes: 4,
    status: 'existing'
  },
  {
    id: 'town-inn-street',
    from: { spaceId: 'town', portalId: 'to_inn_street' },
    to: { spaceId: 'inn_street', portalId: 'to_town' },
    mapWaypoints: [[0.446, 0.523], [0.400, 0.463], [0.353, 0.420], [0.315, 0.385], [0.334, 0.348]],
    bidirectional: true,
    travelMinutes: 3,
    status: 'existing'
  },
  {
    id: 'town-old-pier',
    from: { spaceId: 'town', portalId: 'to_old_pier' },
    to: { spaceId: 'old_pier', portalId: 'to_town' },
    mapWaypoints: [[0.564, 0.553], [0.619, 0.565], [0.652, 0.611], [0.704, 0.647], [0.727, 0.663]],
    bidirectional: true,
    travelMinutes: 4,
    status: 'existing'
  },
  {
    id: 'town-windmill-hill',
    from: { spaceId: 'town', portalId: 'to_windmill_hill' },
    to: { spaceId: 'windmill_hill', portalId: 'to_town' },
    mapWaypoints: [[0.555, 0.538], [0.582, 0.473], [0.580, 0.420], [0.597, 0.378], [0.588, 0.340]],
    bidirectional: true,
    travelMinutes: 6,
    status: 'existing'
  },
  {
    id: 'inn-street-windmill-hill',
    from: { spaceId: 'inn_street', portalId: 'to_windmill_hill' },
    to: { spaceId: 'windmill_hill', portalId: 'to_inn_street' },
    mapWaypoints: [[0.380, 0.287], [0.435, 0.276], [0.476, 0.264], [0.517, 0.241], [0.565, 0.256]],
    bidirectional: true,
    travelMinutes: 5,
    status: 'existing'
  },
  {
    id: 'coast-old-pier',
    from: { spaceId: 'coast', portalId: 'to_old_pier' },
    to: { spaceId: 'old_pier', portalId: 'to_coast' },
    mapWaypoints: [[0.296, 0.743], [0.382, 0.747], [0.459, 0.746], [0.530, 0.695], [0.603, 0.680], [0.681, 0.675]],
    bidirectional: true,
    travelMinutes: 7,
    status: 'existing'
  }
];
