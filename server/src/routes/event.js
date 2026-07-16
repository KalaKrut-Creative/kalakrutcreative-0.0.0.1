const express = require('express');
const { getPrisma } = require('../db.js');

const router = express.Router();
const prismaClient = getPrisma();

// GET all events, with efficient relational fetching
router.get('/', async (req, res) => {
  const { organizerId } = req.query;
  const whereClause = {};

  if (organizerId) {
    whereClause.organizerId = organizerId;
  }

  try {
    const events = await prismaClient.event.findMany({
      where: whereClause,
      include: {
        organizer: {
          select: { name: true, id: true }, // Eagerly load organizer's name and ID
        },
        venue: {
          select: { venueName: true, id: true }, // Eagerly load venue's name and ID
        },
      },
      orderBy: { date: 'asc' },
    });

    // Format the events to maintain frontend compatibility
    const formattedEvents = events.map(event => ({
      ...event,
      startTime: event.date,
      endTime: event.date,
      date: new Date(event.date).toLocaleString(),
      organizer: {
        name: event.organizer ? event.organizer.name : 'Unknown Organizer',
      },
      venueName: event.venue ? event.venue.venueName : 'Unknown Venue',
    }));

    res.json(formattedEvents);
  } catch (error) {
    console.error('Failed to fetch events:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
});

// GET a single event by ID, with efficient relational fetching
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const event = await prismaClient.event.findUnique({
      where: { id },
      include: {
        organizer: { select: { name: true } },
        venue: { select: { venueName: true } },
        tickets: true,
      },
    });

    if (event) {
      // Format the event to maintain frontend compatibility
      const formattedEvent = {
        ...event,
        organizer: {
          name: event.organizer ? event.organizer.name : 'Unknown Organizer',
        },
        venueName: event.venue ? event.venue.venueName : 'Unknown Venue',
      };
      res.json(formattedEvent);
    } else {
      res.status(404).json({ error: 'Event not found' });
    }
  } catch (error) {
    console.error('Failed to fetch event:', error);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
});

// CREATE a new event using relational IDs
router.post('/', async (req, res) => {
  const {
    name,
    description,
    date,
    location,
    image,
    organizerId, // Correct: Use the foreign key ID
    venueId,     // Correct: Use the foreign key ID
    totalTickets,
    ticketPrice,
    ticketCurrency,
    areTicketsNft,
    areTicketsFractionalized,
  } = req.body;

  try {
    const newEvent = await prismaClient.event.create({
      data: {
        name,
        description,
        date: new Date(date),
        location,
        image,
        organizerId, // Store the relation
        venueId,     // Store the relation
        totalTickets: parseInt(totalTickets, 10),
        ticketPrice: parseFloat(ticketPrice),
        ticketCurrency,
        areTicketsNft: !!areTicketsNft,
        areTicketsFractionalized: !!areTicketsFractionalized,
      },
      include: {
        organizer: { select: { name: true } },
        venue: { select: { venueName: true } },
      }
    });

    // Create the corresponding marketplace item using the correct IDs
    await prismaClient.marketplaceItem.create({
      data: {
        title: newEvent.name,
        description: `${newEvent.description} EVENT_ID::${newEvent.id};;`,
        price: newEvent.ticketPrice,
        currency: newEvent.ticketCurrency,
        type: 'Event Ticket',
        image: newEvent.image,
        sellerId: newEvent.organizerId, // Correctly use the organizerId
        status: 'APPROVED',
      },
    }).catch(marketplaceError => {
      console.error('Failed to create marketplace item for new event:', marketplaceError);
    });

    res.status(201).json(newEvent);
  } catch (error) {
    console.error('Failed to create event:', error);
    res.status(500).json({ error: 'Failed to create event, check relational IDs' });
  }
});

// UPDATE an event
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  // Only include fields that are meant to be updatable
  const { name, description, date, location, image, venueId } = req.body;
  
  try {
    const updatedEvent = await prismaClient.event.update({
      where: { id },
      data: {
        name,
        description,
        date: date ? new Date(date) : undefined,
        location,
        image,
        venueId, // Allow updating the venue relation
      },
    });
    res.json(updatedEvent);
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Event not found' });
    }
    console.error('Failed to update event:', error);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

// DELETE an event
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
    console.error('Failed to delete event:', error);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

module.exports = router;
