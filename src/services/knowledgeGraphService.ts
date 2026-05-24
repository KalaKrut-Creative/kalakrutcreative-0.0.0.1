import { MOCK_ROSTER } from '../mockData';
import { UserRole, RosterMember, Lead } from '../types'; 
import { loggingService } from './loggingService';
import { LogLevel, LogCategory } from '@/types/logs';
import { runAIGeneration } from './geminiService';

// --- Interfaces (Node, Edge) remain the same ---
interface Node {
  id: string;
  label: string;
  type: | 'Artist' | 'Venue' | 'Sponsor' | 'DAO Governor' | 'Service' | 'Treasury' | 'Lead';
}
interface Edge {
  source: string;
  target: string;
  label: | 'PLAYS_AT' | 'SPONSORED_BY' | 'USES_SERVICE' | 'OVERSEES' | 'CONNECTED_TO';
}

// --- Initial Data (INITIAL_NODES, INITIAL_EDGES) remains the same ---
const artist = MOCK_ROSTER.find((m) => m.role === UserRole.ARTIST);
const venue = MOCK_ROSTER.find((m) => m.role === UserRole.VENUE);
const sponsor = MOCK_ROSTER.find((m) => m.role === UserRole.SPONSOR);
const daoGovernor = MOCK_ROSTER.find((m) => m.role === UserRole.DAO_GOVERNOR);
export const INITIAL_NODES: Node[] = [
  ...(artist ? [{ id: artist.id, label: artist.name, type: 'Artist' as const }] : []),
  ...(venue ? [{ id: venue.id, label: venue.name, type: 'Venue' as const }] : []),
  ...(sponsor ? [{ id: sponsor.id, label: sponsor.name, type: 'Sponsor' as const }] : []),
  ...(daoGovernor ? [{ id: daoGovernor.id, label: daoGovernor.name, type: 'DAO Governor' as const, }] : []),
  { id: 'service_legal', label: 'Legal Eagle', type: 'Service' },
  { id: 'treasury_main', label: 'Main Treasury', type: 'Treasury' },
];
export const INITIAL_EDGES: Edge[] = [
  ...(artist && venue ? [{ source: artist.id, target: venue.id, label: 'PLAYS_AT' as const }] : []),
  ...(artist && sponsor ? [{ source: artist.id, target: sponsor.id, label: 'SPONSORED_BY' as const, }] : []),
  ...(artist ? [{ source: artist.id, target: 'service_legal', label: 'USES_SERVICE' as const, }] : []),
  ...(daoGovernor && artist ? [{ source: daoGovernor.id, target: artist.id, label: 'OVERSEES' as const, }] : []),
  ...(daoGovernor && venue ? [{ source: daoGovernor.id, target: venue.id, label: 'OVERSEES' as const }] : []),
  ...(daoGovernor && sponsor ? [{ source: daoGovernor.id, target: sponsor.id, label: 'OVERSEES' as const, }] : []),
  ...(daoGovernor ? [{ source: daoGovernor.id, target: 'treasury_main', label: 'CONNECTED_TO' as const, }] : []),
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

  public getRosterMembers(): (RosterMember & { protected?: boolean })[] {
    return this.rosterMembers;
  }

  /**
   * UPGRADED: Uses AI to generate leads based on a user query.
   */
  public async findLeads(query: string): Promise<Lead[]> {
    loggingService.log('Starting AI lead generation', LogLevel.INFO, LogCategory.GRAPH, { query });
    
    const prompt = `Act as a music industry expert booking agent. Based on the following query, generate a list of 3 potential leads. The leads can be venues, festivals, record labels, or other artists.\nQuery: "${query}"\nFor each lead, provide an id, name, and a brief 1-2 sentence 'reason' of why they are a good fit. The 'reason' should be compelling and concise.\nReturn the data as a valid JSON array of objects with the keys: id, name, reason. The id should be a short, URL-friendly slug (e.g., 'venue-the-fillmore'). Do not include any other text, markdown, or explanations outside of the JSON itself.`;

    try {
      const resultText = await runAIGeneration(prompt);

      if (resultText.startsWith('Error:')) {
        loggingService.log('AI service returned an error', LogLevel.ERROR, LogCategory.GRAPH, { error: resultText });
        return []; 
      }

      const results: {id: string; name: string; reason: string;}[] = JSON.parse(resultText);
      
      const leads: Lead[] = results.map(lead => ({ ...lead, status: 'New' }));
      
      loggingService.log('Successfully generated leads with AI', LogLevel.INFO, LogCategory.GRAPH, { count: leads.length });
      return leads;

    } catch (error: any) {
      loggingService.log('Failed to parse AI response', LogLevel.ERROR, LogCategory.GRAPH, { response: error.toString() });
      return [];
    }
  }
}

// --- Singleton Instantiation ---

const knowledgeGraph = new KnowledgeGraph();
knowledgeGraph.loadData(INITIAL_NODES, INITIAL_EDGES);

export { knowledgeGraph };
