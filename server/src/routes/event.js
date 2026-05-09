const express = require('express');
const { getPrisma } = require('../db.js');

const router = express.Router();
const prismaClient = getPrisma();

// Get all events, with optional filtering by organizer
router.get('/', async (req, res) => {
  const { organizerId } = req.query;
  const whereClause = {};

  if (organizerId) {
    whereClause.organizedBy = organizerId;
  }

  try {
    const events = await prismaClient.event.findMany({
      where: whereClause,
      orderBy: { date: 'asc' },
    });

    if (events.length === 0) {
      return res.json([]);
    }

    const organizerIds = [...new Set(events.map(event => event.organizedBy))];

    const organizers = await prismaClient.user.findMany({
      where: {
        id: { in: organizerIds },
      },
      select: {
        id: true,
        name: true,
      },
    });

    const organizerMap = organizers.reduce((map, user) => {
      map[user.id] = user.name;
      return map;
    }, {});

    const eventsWithOrganizer = events.map(event => ({
      ...event,
      startTime: event.date,
      endTime: event.date,
      date: new Date(event.date).toLocaleString(),
      organizer: {
        name: organizerMap[event.organizedBy] || 'Unknown Organizer',
      },
    }));

    res.json(eventsWithOrganizer);
  } catch (error) {
    console.error('Failed to fetch events:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// Get a single event by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const event = await prismaClient.event.findUnique({
      where: { id },
      include: { tickets: true },
    });

    if (event) {
      const organizer = await prismaClient.user.findUnique({
        where: { id: event.organizedBy },
        select: { name: true },
      });

      const eventWithOrganizer = {
        ...event,
        organizer: {
          name: organizer ? organizer.name : 'Unknown Organizer',
        },
      };
      res.json(eventWithOrganizer);
    } else {
      res.status(404).json({ error: 'Event not found' });
    }
  } catch (error) {
    console.error('Failed to fetch event:', error);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
});

// Create a new event and a corresponding marketplace item
router.post('/', async (req, res) => {
  const {
    name,
    description,
    date,
    location,
    image,
    organizedBy,
    venueName,
    totalTickets,
    ticketPrice,
    ticketCurrency,
    areTicketsNft,
    areTicketsFractionalized,
  } = req.body;

  let newEvent;
  try {
    newEvent = await prismaClient.event.create({
      data: {
        name,
        description,
        date: new Date(date),
        location,
        image,
        organizedBy,
        venueName,
        totalTickets: parseInt(totalTickets, 10),
        ticketPrice: parseFloat(ticketPrice),
        ticketCurrency,
        areTicketsNft: !!areTicketsNft,
        areTicketsFractionalized: !!areTicketsFractionalized,
      },
    });

    // Now, create the corresponding marketplace item
    try {
      await prismaClient.marketplaceItem.create({
        data: {
          title: newEvent.name,
          description: `${newEvent.description} EVENT_ID::${newEvent.id};;`,
          price: newEvent.ticketPrice,
          currency: newEvent.ticketCurrency,
          type: 'Event Ticket',
          image: newEvent.image,
          sellerId: newEvent.organizedBy,
          status: 'APPROVED', // Automatically approved as it's linked to a created event
        },
      });
    } catch (marketplaceError) {
      console.error('Failed to create marketplace item for new event:', marketplaceError);
      // We don't want to fail the whole process if this fails, so we just log it.
      // Optionally, we could add cleanup logic here to delete the event if the marketplace item is critical
    }

    res.status(201).json(newEvent);
  } catch (error) {
    console.error('Failed to create event:', error);
    res.status(500).json({ error: 'Failed to create event' });
  }
});


// Update an event
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  const { name, description, date, location, image, venueName } = req.body;
  try {
    const updatedEvent = await prismaClient.event.update({
      where: { id },
      data: {
        name,
        description,
        date: date ? new Date(date) : undefined,
        location,
        image,
        venueName,
      },
    });
    res.json(updatedEvent);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// Delete an event
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await prismaClient.event.delete({
      where: { id },
    });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

module.exports = router;
