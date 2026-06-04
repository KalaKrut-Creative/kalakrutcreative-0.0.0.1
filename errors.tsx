[96msrc/App.tsx[0m:[93m381[0m:[93m34[0m - [91merror[0m[90m TS2339: [0mProperty 'createdAt' does not exist on type 'OnboardingRequest'.

[7m381[0m               date: new Date(req.createdAt),
[7m   [0m [91m                                 ~~~~~~~~~[0m

[96msrc/App.tsx[0m:[93m422[0m:[93m34[0m - [91merror[0m[90m TS2353: [0mObject literal may only specify known properties, and 'isDemo' does not exist in type '{ email: string; password: string; }'.

[7m422[0m           login(role!, 'web2', { isDemo: true });
[7m   [0m [91m                                 ~~~~~~[0m

[96msrc/App.tsx[0m:[93m828[0m:[93m21[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; onOpenExchange: () => void; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & DaoGovernanceProps'.
  Property 'onOpenExchange' does not exist on type 'IntrinsicAttributes & DaoGovernanceProps'.

[7m828[0m                     onOpenExchange={() => setShowTokenExchange(true)}
[7m   [0m [91m                    ~~~~~~~~~~~~~~[0m

[96msrc/components/AdminContracts.tsx[0m:[93m163[0m:[93m77[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; }' is not assignable to type 'IntrinsicAttributes'.
  Property 'currentUserRole' does not exist on type 'IntrinsicAttributes'.

[7m163[0m             {activeTab === 'agreements' ? AgreementsPage : <ContractFactory currentUserRole={currentUserRole} />}
[7m   [0m [91m                                                                            ~~~~~~~~~~~~~~~[0m

[96msrc/components/AdminLeads.tsx[0m:[93m78[0m:[93m30[0m - [91merror[0m[90m TS2345: [0mArgument of type '{ status: string; id: string; name: string; bio: string; genres?: string[]; }' is not assignable to parameter of type 'Lead'.
  Type '{ status: string; id: string; name: string; bio: string; genres?: string[]; }' is missing the following properties from type 'Lead': user, userId, createdAt, updatedAt

[7m78[0m       knowledgeGraph.addLead({ ...artist, status: 'New' });
[7m  [0m [91m                             ~~~~~~~~~~~~~~~~~~~~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m35[0m:[93m28[0m - [91merror[0m[90m TS2339: [0mProperty 'firstName' does not exist on type 'Partial<Artist>'.

[7m35[0m     firstName: initialData.firstName || '',
[7m  [0m [91m                           ~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m36[0m:[93m27[0m - [91merror[0m[90m TS2339: [0mProperty 'lastName' does not exist on type 'Partial<Artist>'.

[7m36[0m     lastName: initialData.lastName || '',
[7m  [0m [91m                          ~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m37[0m:[93m24[0m - [91merror[0m[90m TS2339: [0mProperty 'email' does not exist on type 'Partial<Artist>'.

[7m37[0m     email: initialData.email || '',
[7m  [0m [91m                       ~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m38[0m:[93m28[0m - [91merror[0m[90m TS2339: [0mProperty 'stageName' does not exist on type 'Partial<Artist>'.

[7m38[0m     stageName: initialData.stageName || '',
[7m  [0m [91m                           ~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m39[0m:[93m27[0m - [91merror[0m[90m TS2339: [0mProperty 'location' does not exist on type 'Partial<Artist>'.

[7m39[0m     location: initialData.location || '',
[7m  [0m [91m                          ~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m42[0m:[93m31[0m - [91merror[0m[90m TS2339: [0mProperty 'portfolioUrl' does not exist on type 'Partial<Artist>'.

[7m42[0m     portfolioUrl: initialData.portfolioUrl || '',
[7m  [0m [91m                              ~~~~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m43[0m:[93m29[0m - [91merror[0m[90m TS2339: [0mProperty 'ratePerGig' does not exist on type 'Partial<Artist>'.

[7m43[0m     ratePerGig: initialData.ratePerGig || '',
[7m  [0m [91m                            ~~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m44[0m:[93m25[0m - [91merror[0m[90m TS2339: [0mProperty 'skills' does not exist on type 'Partial<Artist>'.

[7m44[0m     skills: initialData.skills?.join(', ') || '',
[7m  [0m [91m                        ~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m45[0m:[93m28[0m - [91merror[0m[90m TS2339: [0mProperty 'equipment' does not exist on type 'Partial<Artist>'.

[7m45[0m     equipment: initialData.equipment?.join(', ') || '',
[7m  [0m [91m                           ~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m47[0m:[93m32[0m - [91merror[0m[90m TS2339: [0mProperty 'walletAddress' does not exist on type 'Partial<Artist>'.

[7m47[0m     walletAddress: initialData.walletAddress || '',
[7m  [0m [91m                               ~~~~~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m56[0m:[93m21[0m - [91merror[0m[90m TS2339: [0mProperty 'stageName' does not exist on type 'Partial<Artist>'.

[7m56[0m     if (initialData.stageName) {
[7m  [0m [91m                    ~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m57[0m:[93m40[0m - [91merror[0m[90m TS2339: [0mProperty 'stageName' does not exist on type 'Partial<Artist>'.

[7m57[0m       setMusicBrainzSearch(initialData.stageName);
[7m  [0m [91m                                       ~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m59[0m:[93m19[0m - [91merror[0m[90m TS2339: [0mProperty 'stageName' does not exist on type 'Partial<Artist>'.

[7m59[0m   }, [initialData.stageName]);
[7m  [0m [91m                  ~~~~~~~~~[0m

[96msrc/components/ArtistForm.tsx[0m:[93m89[0m:[93m22[0m - [91merror[0m[90m TS2345: [0mArgument of type 'Artist[]' is not assignable to parameter of type 'SetStateAction<Artist[]>'.
  Type 'import("/home/user/KalaKrutCreativeKG1/src/types").Artist[]' is not assignable to type 'import("/home/user/KalaKrutCreativeKG1/src/data/knowledgeGraphSchema").Artist[]'.
    Property 'type' is missing in type 'import("/home/user/KalaKrutCreativeKG1/src/types").Artist' but required in type 'import("/home/user/KalaKrutCreativeKG1/src/data/knowledgeGraphSchema").Artist'.

[7m89[0m     setSearchResults(results);
[7m  [0m [91m                     ~~~~~~~[0m

  [96msrc/data/knowledgeGraphSchema.ts[0m:[93m40[0m:[93m3[0m
    [7m40[0m   type: 'person' | 'group' | 'producer'; // Expanded type
    [7m  [0m [96m  ~~~~[0m
    'type' is declared here.

[96msrc/components/ArtistProfile.tsx[0m:[93m122[0m:[93m13[0m - [91merror[0m[90m TS2739: [0mType '{ id: string; name: string; bio: string; status: string; }' is missing the following properties from type 'Lead': user, userId, createdAt, updatedAt

[7m122[0m       const newAiLead: Lead = {
[7m   [0m [91m            ~~~~~~~~~[0m

[96msrc/components/ContractEditor.tsx[0m:[93m206[0m:[93m22[0m - [91merror[0m[90m TS2339: [0mProperty 'getConnections' does not exist on type 'KnowledgeGraph'.

[7m206[0m                     .getConnections(contract.artistId || '')
[7m   [0m [91m                     ~~~~~~~~~~~~~~[0m

[96msrc/components/CreativeStudio.tsx[0m:[93m477[0m:[93m48[0m - [91merror[0m[90m TS2322: [0mType '"Event"' is not assignable to type '"Image" | "Audio" | "Video" | "Document"'.

[7m477[0m     { id: '2', name: 'Multi-Day Event Ticket', type: 'Event', size: '1 KB', cid: 'QmZ4tDuvesjW3WknFiJnKLwHCnL72vedxjQkDD1mXWo6uco', url: '#', status: 'Minted', tokenId: 1, contractAddress: contractAddresses.KalaKrutNFT },
[7m   [0m [91m                                               ~~~~[0m

  [96msrc/types.ts[0m:[93m770[0m:[93m3[0m
    [7m770[0m   type: 'Image' | 'Audio' | 'Video' | 'Document';
    [7m   [0m [96m  ~~~~[0m
    The expected type comes from property 'type' which is declared here on type 'IPFSAsset'

[96msrc/components/CreativeStudio.tsx[0m:[93m578[0m:[93m81[0m - [91merror[0m[90m TS2322: [0mType 'string' is not assignable to type '"Image" | "Audio" | "Video" | "Document"'.

[7m578[0m       const newAsset: IPFSAsset = { id: Date.now().toString(), name: file.name, type: file.type.split('/')[0], size: `${(file.size / 1024 / 1024).toFixed(2)} MB`, cid: url.split('/').pop() || '', url, status: 'Pinned', timestamp: new Date().toLocaleString() };
[7m   [0m [91m                                                                                ~~~~[0m

  [96msrc/types.ts[0m:[93m770[0m:[93m3[0m
    [7m770[0m   type: 'Image' | 'Audio' | 'Video' | 'Document';
    [7m   [0m [96m  ~~~~[0m
    The expected type comes from property 'type' which is declared here on type 'IPFSAsset'

[96msrc/components/CreativeStudio.tsx[0m:[93m646[0m:[93m94[0m - [91merror[0m[90m TS2339: [0mProperty 'abi' does not exist on type '({ inputs: { internalType: string; name: string; type: string; }[]; stateMutability: string; type: string; name?: undefined; anonymous?: undefined; outputs?: undefined; } | { inputs: { internalType: string; name: string; type: string; }[]; ... 4 more ...; outputs?: undefined; } | { ...; } | { ...; })[]'.

[7m646[0m       const factory = new ethers.Contract(contractAddresses.ContractFactory, ContractFactory.abi, signer);
[7m   [0m [91m                                                                                             ~~~[0m

[96msrc/components/CreativeStudio.tsx[0m:[93m665[0m:[93m87[0m - [91merror[0m[90m TS2322: [0mType '"Event Ticket"' is not assignable to type '"Image" | "Audio" | "Video" | "Document"'.

[7m665[0m         const newAsset: IPFSAsset = { id: Date.now().toString(), name: newTicketName, type: 'Event Ticket', size: '0.1 MB', cid: 'Qmock...timesplit', url: '#', status: 'Minted', tokenId: Math.floor(Math.random() * 10000), contractAddress: ethers.Wallet.createRandom().address };
[7m   [0m [91m                                                                                      ~~~~[0m

  [96msrc/types.ts[0m:[93m770[0m:[93m3[0m
    [7m770[0m   type: 'Image' | 'Audio' | 'Video' | 'Document';
    [7m   [0m [96m  ~~~~[0m
    The expected type comes from property 'type' which is declared here on type 'IPFSAsset'

[96msrc/components/DaoGovernance.tsx[0m:[93m91[0m:[93m8[0m - [91merror[0m[90m TS2339: [0mProperty 'getAllNodes' does not exist on type 'KnowledgeGraph'.

[7m91[0m       .getAllNodes()
[7m  [0m [91m       ~~~~~~~~~~~[0m

[96msrc/components/Forum.tsx[0m:[93m243[0m:[93m7[0m - [91merror[0m[90m TS2322: [0mType 'string' is not assignable to type '"Collaboration" | "Gear Swap" | "General" | "Showcase"'.

[7m243[0m       category: newCategory,
[7m   [0m [91m      ~~~~~~~~[0m

  [96msrc/types.ts[0m:[93m536[0m:[93m3[0m
    [7m536[0m   category: 'Collaboration' | 'Gear Swap' | 'General' | 'Showcase';
    [7m   [0m [96m  ~~~~~~~~[0m
    The expected type comes from property 'category' which is declared here on type 'ForumThread'

[96msrc/components/LeadsAndAi.tsx[0m:[93m128[0m:[93m17[0m - [91merror[0m[90m TS2339: [0mProperty 'reason' does not exist on type 'Lead'.

[7m128[0m       bio: lead.reason || `AI Generated Lead`,
[7m   [0m [91m                ~~~~~~[0m

[96msrc/components/LeadsAndAi.tsx[0m:[93m183[0m:[93m67[0m - [91merror[0m[90m TS2339: [0mProperty 'reason' does not exist on type 'Lead'.

[7m183[0m                     <td className="px-6 py-4 text-kala-300">{lead.reason}</td>
[7m   [0m [91m                                                                  ~~~~~~[0m

[96msrc/components/Roster.tsx[0m:[93m42[0m:[93m40[0m - [91merror[0m[90m TS2339: [0mProperty 'getRosterMembers' does not exist on type 'KnowledgeGraph'.

[7m42[0m   const rosterMembers = knowledgeGraph.getRosterMembers();
[7m  [0m [91m                                       ~~~~~~~~~~~~~~~~[0m

[96msrc/components/WhitePaper.tsx[0m:[93m29[0m:[93m34[0m - [91merror[0m[90m TS2345: [0mArgument of type '{ margin: readonly [0.5, 0.5, 0.5, 0.5]; filename: string; image: { type: "jpeg"; quality: number; }; html2canvas: { scale: number; useCORS: boolean; }; jsPDF: { unit: string; format: string; orientation: "portrait"; }; }' is not assignable to parameter of type 'Html2PdfOptions'.
  Types of property 'margin' are incompatible.
    Type 'readonly [0.5, 0.5, 0.5, 0.5]' is not assignable to type 'number | [number, number] | [number, number, number, number]'.
      The type 'readonly [0.5, 0.5, 0.5, 0.5]' is 'readonly' and cannot be assigned to the mutable type '[number, number, number, number]'.

[7m29[0m     html2pdf().from(element).set(opt).save();
[7m  [0m [91m                                 ~~~[0m

[96msrc/components/tables/EventRealDataTable.tsx[0m:[93m102[0m:[93m33[0m - [91merror[0m[90m TS2345: [0mArgument of type '(e: { args: { id: { toString: () => string; }; }; }) => string' is not assignable to parameter of type '(value: Log | EventLog, index: number, array: (Log | EventLog)[]) => string'.
  Types of parameters 'e' and 'value' are incompatible.
    Type 'Log | EventLog' is not assignable to type '{ args: { id: { toString: () => string; }; }; }'.
      Property 'args' is missing in type 'Log' but required in type '{ args: { id: { toString: () => string; }; }; }'.

[7m102[0m             ...singleEvents.map((e: { args: { id: { toString: () => string; }; }; }) => e.args.id.toString()),
[7m   [0m [91m                                ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~[0m

  [96msrc/components/tables/EventRealDataTable.tsx[0m:[93m102[0m:[93m39[0m
    [7m102[0m             ...singleEvents.map((e: { args: { id: { toString: () => string; }; }; }) => e.args.id.toString()),
    [7m   [0m [96m                                      ~~~~[0m
    'args' is declared here.

[96msrc/components/tables/EventRealDataTable.tsx[0m:[93m103[0m:[93m36[0m - [91merror[0m[90m TS2345: [0mArgument of type '(e: { args: { ids: { map: (arg0: (id: { toString: () => string; }) => string) => string[]; }; }; }) => string[]' is not assignable to parameter of type '(this: undefined, value: Log | EventLog, index: number, array: (Log | EventLog)[]) => string | readonly string[]'.
  Types of parameters 'e' and 'value' are incompatible.
    Type 'Log | EventLog' is not assignable to type '{ args: { ids: { map: (arg0: (id: { toString: () => string; }) => string) => string[]; }; }; }'.
      Property 'args' is missing in type 'Log' but required in type '{ args: { ids: { map: (arg0: (id: { toString: () => string; }) => string) => string[]; }; }; }'.

[7m103[0m             ...batchEvents.flatMap((e: { args: { ids: { map: (arg0: (id: { toString: () => string; }) => string) => string[]; }; }; }) => e.args.ids.map((id: { toString: () => string; }) => id.toString()))
[7m   [0m [91m                                   ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~[0m

  [96msrc/components/tables/EventRealDataTable.tsx[0m:[93m103[0m:[93m42[0m
    [7m103[0m             ...batchEvents.flatMap((e: { args: { ids: { map: (arg0: (id: { toString: () => string; }) => string) => string[]; }; }; }) => e.args.ids.map((id: { toString: () => string; }) => id.toString()))
    [7m   [0m [96m                                         ~~~~[0m
    'args' is declared here.

[96msrc/components/tables/OrganizerRealDataTable.tsx[0m:[93m69[0m:[93m68[0m - [91merror[0m[90m TS2339: [0mProperty 'role' does not exist on type 'OrganizerProfile'.

[7m69[0m         setOrganizers(data.filter((user: OrganizerProfile) => user.role === UserRole.ORGANIZER));
[7m  [0m [91m                                                                   ~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m70[0m:[93m19[0m - [91merror[0m[90m TS2352: [0mConversion of type '({ id: string; eventName: string; artistId: string; artistName: string; status: string; budget: string; currency: string; sentDate: string; paymentType: string; isUrgent: boolean; receiverNote: string; contractData: { ...; }; proposerId: string; milestones?: undefined; } | { ...; })[]' to type 'Proposal[]' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
  Type '{ id: string; eventName: string; artistId: string; artistName: string; status: string; budget: string; currency: string; sentDate: string; paymentType: string; isUrgent: boolean; receiverNote: string; contractData: { ...; }; proposerId: string; milestones?: undefined; } | { ...; }' is not comparable to type 'Proposal'.
    Type '{ id: string; eventName: string; artistId: string; artistName: string; status: string; budget: string; currency: string; sentDate: string; paymentType: string; isUrgent: boolean; receiverNote: string; milestones: { ...; }[]; contractData: { ...; }; proposerId: string; }' is missing the following properties from type 'Proposal': title, description

[7m70[0m       finalData = mockProposalData as Proposal[];
[7m  [0m [91m                  ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m74[0m:[93m36[0m - [91merror[0m[90m TS2339: [0mProperty 'sentDate' does not exist on type 'Proposal'.

[7m74[0m         .sort((a, b) => new Date(b.sentDate).getTime() - new Date(a.sentDate).getTime());
[7m  [0m [91m                                   ~~~~~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m74[0m:[93m69[0m - [91merror[0m[90m TS2339: [0mProperty 'sentDate' does not exist on type 'Proposal'.

[7m74[0m         .sort((a, b) => new Date(b.sentDate).getTime() - new Date(a.sentDate).getTime());
[7m  [0m [91m                                                                    ~~~~~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m152[0m:[93m60[0m - [91merror[0m[90m TS2339: [0mProperty 'eventName' does not exist on type 'Proposal'.

[7m152[0m               <TableCell className="font-medium">{proposal.eventName || 'N/A'}</TableCell>
[7m   [0m [91m                                                           ~~~~~~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m154[0m:[93m36[0m - [91merror[0m[90m TS2339: [0mProperty 'artistName' does not exist on type 'Proposal'.

[7m154[0m               <TableCell>{proposal.artistName || 'N/A'}</TableCell>
[7m   [0m [91m                                   ~~~~~~~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m156[0m:[93m36[0m - [91merror[0m[90m TS2339: [0mProperty 'sentDate' does not exist on type 'Proposal'.

[7m156[0m               <TableCell>{proposal.sentDate ? new Date(proposal.sentDate).toLocaleDateString() : 'N/A'}</TableCell>
[7m   [0m [91m                                   ~~~~~~~~[0m

[96msrc/components/tables/ProposalRealDataTable.tsx[0m:[93m156[0m:[93m65[0m - [91merror[0m[90m TS2339: [0mProperty 'sentDate' does not exist on type 'Proposal'.

[7m156[0m               <TableCell>{proposal.sentDate ? new Date(proposal.sentDate).toLocaleDateString() : 'N/A'}</TableCell>
[7m   [0m [91m                                                                ~~~~~~~~[0m

[96msrc/components/tables/RosterRealDataTable.tsx[0m:[93m33[0m:[93m12[0m - [91merror[0m[90m TS2352: [0mConversion of type '{ id: string; name: string; role: string; avatar: string; location: string; verified: boolean; rating: number; assets: { ips: number; events: number; services: number; productions: number; nfts: number; }; subscriberOnly: { ...; }; }[]' to type 'RosterMember[]' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
  Type '{ id: string; name: string; role: string; avatar: string; location: string; verified: boolean; rating: number; assets: { ips: number; events: number; services: number; productions: number; nfts: number; }; subscriberOnly: { ...; }; }' is not comparable to type 'RosterMember'.
    Types of property 'assets' are incompatible.
      Type '{ ips: number; events: number; services: number; productions: number; nfts: number; }' is missing the following properties from type 'RosterMemberAsset': contents, products, equipment, instruments, tickets

[7m33[0m           (mockRosterData as RosterMember[]).map((member) => ({
[7m  [0m [91m           ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~[0m

[96msrc/components/tables/UrgentBookingsRealDataTable.tsx[0m:[93m70[0m:[93m23[0m - [91merror[0m[90m TS2352: [0mConversion of type 'UrgentBooking' to type 'Record<string, unknown>' may be a mistake because neither type sufficiently overlaps with the other. If this was intentional, convert the expression to 'unknown' first.
  Index signature for type 'string' is missing in type 'UrgentBooking'.

[7m70[0m           `"${String((row as Record<string, unknown>)[header]).replace(/"/g, '""')}"`
[7m  [0m [91m                      ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~[0m

[96msrc/contexts/AuthContext.tsx[0m:[93m73[0m:[93m91[0m - [91merror[0m[90m TS2345: [0mArgument of type 'RosterMember' is not assignable to parameter of type 'Record<string, unknown>'.
  Index signature for type 'string' is missing in type 'RosterMember'.

[7m73[0m         loggingService.log('Restored user from storage', LogLevel.INFO, LogCategory.AUTH, user);
[7m  [0m [91m                                                                                          ~~~~[0m

[96msrc/contexts/WalletContext.tsx[0m:[93m110[0m:[93m6[0m - [91merror[0m[90m TS2739: [0mType '{ children: Element; chainAdapters: Adapters; chainNamespaces: ChainNamespace[]; options: AppKitOptions; features: Features; ... 46 more ...; handleUnsafeRPCRequest: () => void; }' is missing the following properties from type 'CreateAppKit': projectId, networks

[7m110[0m     <AppKitProvider {...web3Modal}>
[7m   [0m [91m     ~~~~~~~~~~~~~~[0m

[96msrc/contexts/WalletContext.tsx[0m:[93m128[0m:[93m13[0m - [91merror[0m[90m TS2339: [0mProperty 'state' does not exist on type '{ open: <View extends Views>(options?: OpenOptions<View>) => Promise<void | { hash: string; }>; close: () => Promise<void>; }'.

[7m128[0m     const { state, disconnect, open } = useAppKit();
[7m   [0m [91m            ~~~~~[0m

[96msrc/contexts/WalletContext.tsx[0m:[93m128[0m:[93m20[0m - [91merror[0m[90m TS2339: [0mProperty 'disconnect' does not exist on type '{ open: <View extends Views>(options?: OpenOptions<View>) => Promise<void | { hash: string; }>; close: () => Promise<void>; }'.

[7m128[0m     const { state, disconnect, open } = useAppKit();
[7m   [0m [91m                   ~~~~~~~~~~[0m

[96msrc/hooks/data/useContracts.ts[0m:[93m52[0m:[93m109[0m - [91merror[0m[90m TS2339: [0mProperty 'abi' does not exist on type '({ inputs: { internalType: string; name: string; type: string; }[]; stateMutability: string; type: string; name?: undefined; anonymous?: undefined; outputs?: undefined; } | { inputs: { internalType: string; name: string; type: string; }[]; ... 4 more ...; outputs?: undefined; } | { ...; } | { ...; })[]'.

[7m52[0m           const contractFactory = new ethers.Contract(contractAddresses.ContractFactory, ContractFactoryABI.abi, provider);
[7m  [0m [91m                                                                                                            ~~~[0m

[96msrc/mockData.ts[0m:[93m44[0m:[93m5[0m - [91merror[0m[90m TS2353: [0mObject literal may only specify known properties, and 'reason' does not exist in type 'Lead'.

[7m44[0m     reason: 'Iconic venue, perfect for artists with a strong local following.',
[7m  [0m [91m    ~~~~~~[0m

[96msrc/mockData.ts[0m:[93m50[0m:[93m5[0m - [91merror[0m[90m TS2353: [0mObject literal may only specify known properties, and 'reason' does not exist in type 'Lead'.

[7m50[0m     reason: 'A great opportunity for exposure to industry professionals.',
[7m  [0m [91m    ~~~~~~[0m

[96msrc/mockData.ts[0m:[93m56[0m:[93m5[0m - [91merror[0m[90m TS2353: [0mObject literal may only specify known properties, and 'reason' does not exist in type 'Lead'.

[7m56[0m     reason: 'Known for signing innovative artists and pushing boundaries.',
[7m  [0m [91m    ~~~~~~[0m

[96msrc/mockData.ts[0m:[93m890[0m:[93m5[0m - [91merror[0m[90m TS2322: [0mType '"Profile Verification"' is not assignable to type '"Account" | "Transaction" | "Proposal" | "Payment" | "Technical"'.

[7m890[0m     subject: 'Profile Verification',
[7m   [0m [91m    ~~~~~~~[0m

  [96msrc/types.ts[0m:[93m789[0m:[93m3[0m
    [7m789[0m   subject: 'Transaction' | 'Proposal' | 'Payment' | 'Technical' | 'Account';
    [7m   [0m [96m  ~~~~~~~[0m
    The expected type comes from property 'subject' which is declared here on type 'SupportTicket'

[96msrc/mockData.ts[0m:[93m900[0m:[93m5[0m - [91merror[0m[90m TS2322: [0mType '"Cannot connect my wallet"' is not assignable to type '"Account" | "Transaction" | "Proposal" | "Payment" | "Technical"'.

[7m900[0m     subject: 'Cannot connect my wallet',
[7m   [0m [91m    ~~~~~~~[0m

  [96msrc/types.ts[0m:[93m789[0m:[93m3[0m
    [7m789[0m   subject: 'Transaction' | 'Proposal' | 'Payment' | 'Technical' | 'Account';
    [7m   [0m [96m  ~~~~~~~[0m
    The expected type comes from property 'subject' which is declared here on type 'SupportTicket'

[96msrc/mockData.ts[0m:[93m916[0m:[93m5[0m - [91merror[0m[90m TS2322: [0mType '"How do I create an NFT?"' is not assignable to type '"Account" | "Transaction" | "Proposal" | "Payment" | "Technical"'.

[7m916[0m     subject: 'How do I create an NFT?',
[7m   [0m [91m    ~~~~~~~[0m

  [96msrc/types.ts[0m:[93m789[0m:[93m3[0m
    [7m789[0m   subject: 'Transaction' | 'Proposal' | 'Payment' | 'Technical' | 'Account';
    [7m   [0m [96m  ~~~~~~~[0m
    The expected type comes from property 'subject' which is declared here on type 'SupportTicket'

[96msrc/oldApp.tsx[0m:[93m373[0m:[93m34[0m - [91merror[0m[90m TS2339: [0mProperty 'createdAt' does not exist on type 'OnboardingRequest'.

[7m373[0m               date: new Date(req.createdAt),
[7m   [0m [91m                                 ~~~~~~~~~[0m

[96msrc/oldApp.tsx[0m:[93m413[0m:[93m34[0m - [91merror[0m[90m TS2353: [0mObject literal may only specify known properties, and 'isDemo' does not exist in type '{ email: string; password: string; }'.

[7m413[0m           login(role!, 'web2', { isDemo: true });
[7m   [0m [91m                                 ~~~~~~[0m

[96msrc/oldApp.tsx[0m:[93m818[0m:[93m21[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; onOpenExchange: () => void; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & DaoGovernanceProps'.
  Property 'onOpenExchange' does not exist on type 'IntrinsicAttributes & DaoGovernanceProps'.

[7m818[0m                     onOpenExchange={() => setShowTokenExchange(true)}
[7m   [0m [91m                    ~~~~~~~~~~~~~~[0m

[96msrc/pages/ContractFactoryPage.tsx[0m:[93m24[0m:[93m39[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes'.
  Property 'currentUserRole' does not exist on type 'IntrinsicAttributes'.

[7m24[0m         <ContractFactoryRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />
[7m  [0m [91m                                      ~~~~~~~~~~~~~~~[0m

[96msrc/pages/DashboardPage.tsx[0m:[93m55[0m:[93m78[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & ServiceProviderRealDataTableProps'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & ServiceProviderRealDataTableProps'.

[7m55[0m             <ServiceProviderRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
[7m  [0m [91m                                                                             ~~~~~~~~~~~~~[0m

[96msrc/pages/DashboardPage.tsx[0m:[93m56[0m:[93m72[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.

[7m56[0m             <OrganizerRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
[7m  [0m [91m                                                                       ~~~~~~~~~~~~~[0m

[96msrc/pages/DashboardPage.tsx[0m:[93m58[0m:[93m71[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.

[7m58[0m             <RevellerRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
[7m  [0m [91m                                                                      ~~~~~~~~~~~~~[0m

[96msrc/pages/DashboardPage.tsx[0m:[93m67[0m:[93m74[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & TransactionRealDataTableProps'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & TransactionRealDataTableProps'.

[7m67[0m             <TransactionRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
[7m  [0m [91m                                                                         ~~~~~~~~~~~~~[0m

[96msrc/pages/OrganizerPage.tsx[0m:[93m24[0m:[93m67[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.

[7m24[0m         <OrganizerRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />
[7m  [0m [91m                                                                  ~~~~~~~~~~~~~[0m

[96msrc/pages/RevellerPage.tsx[0m:[93m25[0m:[93m71[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.

[7m25[0m             <RevellerRealDataTable currentUserRole={currentUser.role} currentUserId={currentUser.id} />
[7m  [0m [91m                                                                      ~~~~~~~~~~~~~[0m

[96msrc/pages/RosterPage.tsx[0m:[93m41[0m:[93m68[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.

[7m41[0m           <RevellerRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />
[7m  [0m [91m                                                                   ~~~~~~~~~~~~~[0m

[96msrc/pages/RosterPage.tsx[0m:[93m45[0m:[93m69[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & { currentUserRole: UserRole; }'.

[7m45[0m           <OrganizerRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />
[7m  [0m [91m                                                                    ~~~~~~~~~~~~~[0m

[96msrc/pages/RosterPage.tsx[0m:[93m53[0m:[93m75[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & ServiceProviderRealDataTableProps'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & ServiceProviderRealDataTableProps'.

[7m53[0m           <ServiceProviderRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />
[7m  [0m [91m                                                                          ~~~~~~~~~~~~~[0m

[96msrc/pages/ServiceProviderPage.tsx[0m:[93m24[0m:[93m73[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes & ServiceProviderRealDataTableProps'.
  Property 'currentUserId' does not exist on type 'IntrinsicAttributes & ServiceProviderRealDataTableProps'.

[7m24[0m         <ServiceProviderRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />
[7m  [0m [91m                                                                        ~~~~~~~~~~~~~[0m

[96msrc/pages/TablesPage.tsx[0m:[93m133[0m:[93m46[0m - [91merror[0m[90m TS2322: [0mType '{ currentUserRole: UserRole; currentUserId: string; }' is not assignable to type 'IntrinsicAttributes'.
  Property 'currentUserRole' does not exist on type 'IntrinsicAttributes'.

[7m133[0m         return <ContractFactoryRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />;
[7m   [0m [91m                                             ~~~~~~~~~~~~~~~[0m

[96msrc/wallet/web3modal.ts[0m:[93m20[0m:[93m14[0m - [91merror[0m[90m TS2322: [0mType 'EthersAdapter' is not assignable to type 'ChainAdapter'.
  Types of property 'connectionControllerClient' are incompatible.
    Type 'ConnectionControllerClient' is missing the following properties from type 'ConnectionControllerClient': disconnectConnector, writeSolanaTransaction, grantPermissions, revokePermissions, and 3 more.

[7m20[0m   adapters: [new EthersAdapter()],
[7m  [0m [91m             ~~~~~~~~~~~~~~~~~~~[0m


Found 70 errors in 30 files.

Errors  Files
     3  src/App.tsx[90m:381[0m
     1  src/components/AdminContracts.tsx[90m:163[0m
     1  src/components/AdminLeads.tsx[90m:78[0m
    14  src/components/ArtistForm.tsx[90m:35[0m
     1  src/components/ArtistProfile.tsx[90m:122[0m
     1  src/components/ContractEditor.tsx[90m:206[0m
     4  src/components/CreativeStudio.tsx[90m:477[0m
     1  src/components/DaoGovernance.tsx[90m:91[0m
     1  src/components/Forum.tsx[90m:243[0m
     2  src/components/LeadsAndAi.tsx[90m:128[0m
     1  src/components/Roster.tsx[90m:42[0m
     1  src/components/WhitePaper.tsx[90m:29[0m
     2  src/components/tables/EventRealDataTable.tsx[90m:102[0m
     1  src/components/tables/OrganizerRealDataTable.tsx[90m:69[0m
     7  src/components/tables/ProposalRealDataTable.tsx[90m:70[0m
     1  src/components/tables/RosterRealDataTable.tsx[90m:33[0m
     1  src/components/tables/UrgentBookingsRealDataTable.tsx[90m:70[0m
     1  src/contexts/AuthContext.tsx[90m:73[0m
     3  src/contexts/WalletContext.tsx[90m:110[0m
     1  src/hooks/data/useContracts.ts[90m:52[0m
     6  src/mockData.ts[90m:44[0m
     3  src/oldApp.tsx[90m:373[0m
     1  src/pages/ContractFactoryPage.tsx[90m:24[0m
     4  src/pages/DashboardPage.tsx[90m:55[0m
     1  src/pages/OrganizerPage.tsx[90m:24[0m
     1  src/pages/RevellerPage.tsx[90m:25[0m
     3  src/pages/RosterPage.tsx[90m:41[0m
     1  src/pages/ServiceProviderPage.tsx[90m:24[0m
     1  src/pages/TablesPage.tsx[90m:133[0m
     1  src/wallet/web3modal.ts[90m:20[0m
