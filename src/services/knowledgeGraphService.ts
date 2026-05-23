import { MOCK_ROSTER } from '../mockData';
import { UserRole, RosterMember, Lead } from '../types';
import { loggingService } from './loggingService';
import { LogLevel, LogCategory } from '@/types/logs';

// --- Explicit Data Definition for Reusability ---

// Define Node interface for clarity
interface Node {
  id: string;
  label: string;
  type:
    | 'Artist'
    | 'Venue'
    | 'Sponsor'
    | 'DAO Governor'
    | 'Service'
    | 'Treasury'
    | 'Lead';
}

// Define Edge interface for clarity
interface Edge {
  source: string;
  target: string;
  label:
    | 'PLAYS_AT'
    | 'SPONSORED_BY'
    | 'USES_SERVICE'
    | 'OVERSEES'
    | 'CONNECTED_TO';
}

// Helper to find mock users safely
const artist = MOCK_ROSTER.find((m) => m.role === UserRole.ARTIST);
const venue = MOCK_ROSTER.find((m) => m.role === UserRole.VENUE);
const sponsor = MOCK_ROSTER.find((m) => m.role === UserRole.SPONSOR);
const daoGovernor = MOCK_ROSTER.find((m) => m.role === UserRole.DAO_GOVERNOR);

// Exportable Nodes and Edges for database seeding or other uses
export const INITIAL_NODES: Node[] = [
  ...(artist
    ? [{ id: artist.id, label: artist.name, type: 'Artist' as const }]
    : []),
  ...(venue
    ? [{ id: venue.id, label: venue.name, type: 'Venue' as const }]
    : []),
  ...(sponsor
    ? [{ id: sponsor.id, label: sponsor.name, type: 'Sponsor' as const }]
    : []),
  ...(daoGovernor
    ? [
        {
          id: daoGovernor.id,
          label: daoGovernor.name,
          type: 'DAO Governor' as const,
        },
      ]
    : []),
  { id: 'service_legal', label: 'Legal Eagle', type: 'Service' },
  { id: 'treasury_main', label: 'Main Treasury', type: 'Treasury' },
];

export const INITIAL_EDGES: Edge[] = [
  // Artist connections
  ...(artist && venue
    ? [{ source: artist.id, target: venue.id, label: 'PLAYS_AT' as const }]
    : []),
  ...(artist && sponsor
    ? [
        {
          source: artist.id,
          target: sponsor.id,
          label: 'SPONSORED_BY' as const,
        },
      ]
    : []),
  ...(artist
    ? [
        {
          source: artist.id,
          target: 'service_legal',
          label: 'USES_SERVICE' as const,
        },
      ]
    : []),

  // DAO Governor connections
  ...(daoGovernor && artist
    ? [
        {
          source: daoGovernor.id,
          target: artist.id,
          label: 'OVERSEES' as const,
        },
      ]
    : []),
  ...(daoGovernor && venue
    ? [{ source: daoGovernor.id, target: venue.id, label: 'OVERSEES' as const }]
    : []),
  ...(daoGovernor && sponsor
    ? [
        {
          source: daoGovernor.id,
          target: sponsor.id,
          label: 'OVERSEES' as const,
        },
      ]
    : []),
  ...(daoGovernor
    ? [
        {
          source: daoGovernor.id,
          target: 'treasury_main',
          label: 'CONNECTED_TO' as const,
        },
      ]
    : []),
];

// --- KnowledgeGraph Class Implementation ---

class KnowledgeGraph {
  private connections: Map<string, string[]>;
  public nodes: Node[];
  public edges: Edge[];
  private rosterMembers: (RosterMember & { protected?: boolean })[] = [];

  constructor() {
    this.connections = new Map();
    this.nodes = [];
    this.edges = [];
    this.fetchRosterMembers();
  }

  /**
   * Loads nodes and edges and builds the internal connection map.
   */
  public loadData(nodes: Node[], edges: Edge[]): void {
    this.nodes = nodes;
    this.edges = edges;
    this.connections.clear();

    edges.forEach((edge) => {
      const targetNode = nodes.find((n) => n.id === edge.target);
      const connectionLabel = targetNode
        ? `${targetNode.type}:${targetNode.label}`
        : edge.target;
      if (!this.connections.has(edge.source)) {
        this.connections.set(edge.source, []);
      }
      this.connections.get(edge.source)!.push(connectionLabel);

      const sourceNode = nodes.find((n) => n.id === edge.source);
      if (sourceNode) {
        const reverseConnectionLabel = `${sourceNode.type}:${sourceNode.label}`;
        if (!this.connections.has(edge.target)) {
          this.connections.set(edge.target, []);
        }
        if (
          !this.connections.get(edge.target)!.includes(reverseConnectionLabel)
        ) {
          this.connections.get(edge.target)!.push(reverseConnectionLabel);
        }
      }
    });
  }

  public addLead(lead: Lead): void {
    if (this.nodes.some(node => node.id === lead.id)) {
      loggingService.log('Attempted to add a duplicate lead to the knowledge graph', LogLevel.WARN, LogCategory.GRAPH, { leadId: lead.id });
      return;
    }

    const newNode: Node = {
      id: lead.id,
      label: lead.name,
      type: 'Lead',
    };

    this.nodes.push(newNode);
    loggingService.log('Added new lead to the knowledge graph', LogLevel.INFO, LogCategory.GRAPH, { leadId: lead.id, name: lead.name });
  }


  /**
   * Retrieves all connections for a given entity ID.
   */
  public getConnections(id: string): string[] {
    return this.connections.get(id) || [];
  }

  public getAllNodes(): Node[] {
    return this.nodes;
  }

  private async fetchRosterMembers() {
    try {
      const response = await fetch('/roster-members.json');
      if (!response.ok) {
        throw new Error(`Failed to fetch roster members with status: ${response.status}`);
      }
      const realMembers: RosterMember[] = await response.json();
      
      if (!Array.isArray(realMembers)) {
        loggingService.log('Expected an array of roster members', LogLevel.WARN, LogCategory.SYSTEM, { received: realMembers });
        this.rosterMembers = MOCK_ROSTER.map((member) => ({
            ...member,
            protected: member.role === UserRole.SPONSOR,
        }));
        return;
      }

      loggingService.log('Successfully fetched roster members', LogLevel.INFO, LogCategory.SYSTEM, { count: realMembers.length });
      this.rosterMembers = [
        ...MOCK_ROSTER.map((member) => ({
          ...member,
          protected: member.role === UserRole.SPONSOR,
        })),
        ...realMembers.map((member: RosterMember) => ({
          ...member,
          protected: member.role === UserRole.SPONSOR,
        })),
      ];
    } catch (error) {
      loggingService.log('Error fetching roster members', LogLevel.ERROR, LogCategory.SYSTEM, { error: error instanceof Error ? error.message : String(error) });
      this.rosterMembers = MOCK_ROSTER.map((member) => ({
        ...member,
        protected: member.role === UserRole.SPONSOR,
      }));
    }
  }


  /**
   * Retrieves the full community roster and enriches it with dynamic properties.
   */
  public getRosterMembers(): (RosterMember & { protected?: boolean })[] {
    return this.rosterMembers;
  }

  /**
   * Simulates running a complex query against the knowledge graph to find leads.
   * In a real system, this would involve graph traversal and pattern matching.
   */
  public findLeads(query: string): Lead[] {
    // Mock implementation based on query keywords
    if (query.includes('releases') && query.includes('no upcoming events')) {
      loggingService.log('Finding leads for new releases with no upcoming events', LogLevel.INFO, LogCategory.GRAPH, { query });
      return [
        {
          id: 'ai-l1',
          name: 'DJ Quantum',
          reason: 'Has 3 new tracks, zero upcoming gigs.',
          status: 'New'
        },
        {
          id: 'ai-l2',
          name: 'The Vinylists',
          reason: 'Album dropped last month, no tour dates.',
          status: 'New'
        },
      ];
    }
    return [];
  }
}

// --- Singleton Instantiation ---

const knowledgeGraph = new KnowledgeGraph();
knowledgeGraph.loadData(INITIAL_NODES, INITIAL_EDGES);

export { knowledgeGraph };
