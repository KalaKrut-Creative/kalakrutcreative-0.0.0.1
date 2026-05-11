import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ethers } from 'ethers';
import {
  ArrowLeft,
  BrainCircuit,
  Mic,
  Music,
  Film,
  Brush,
  Sparkles,
  Wand2,
  Search,
  Save,
  Trash2,
  PlusCircle,
  CheckCircle,
  UploadCloud,
  File as FileIcon,
  Loader2,
  Database,
  Wallet,
  ShieldAlert,
  Image as ImageIcon,
  X,
  Network,
  Info,
  GitCommit,
  RefreshCw,
} from 'lucide-react';
import { useDrag, useDrop, DndProvider } from 'react-dnd';
import { HTML5Backend } from 'react-dnd-html5-backend';
import { useToast } from '../contexts/ToastContext';
import Layers from './Layers';
import { IPFSAsset } from '../types';
import { useWallet } from '../contexts/WalletContext';
import {
  checkContentForViolation,
  MODERATION_WARNING_TEXT,
} from '../services/moderationService';
import { contractAddresses } from '../data/contractAddresses';
import ContractFactory from '../abis/ContractFactory.json';
import KalaKrutNFT from '../abis/KalaKrutNFT.json';
import Fractionalizer from '../abis/Fractionalizer.json';
import { uploadToIPFS } from '../utils/ipfs';


// --- Mint Confirmation Modal ---
interface MintConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  asset: IPFSAsset | null;
}

const MintConfirmationModal: React.FC<MintConfirmationModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  asset,
}) => {
  const { getChainId, switchNetwork } = useWallet();
  const [networkName, setNetworkName] = useState<string | undefined>();

  useEffect(() => {
    const chainId = getChainId();
    // Simple mapping for demonstration. You might want a more robust solution.
    const name = chainId === 80002 ? 'Amoy' : chainId === 137 ? 'Polygon' : 'Other';
    setNetworkName(name);
  }, [getChainId]);

  if (!isOpen || !asset) return null;

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="bg-kala-950 border border-kala-800 rounded-2xl p-8 w-full max-w-lg shadow-2xl"
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <Sparkles className="text-kala-secondary" />
            Confirm Mint
          </h2>
          <button onClick={onClose} className="text-kala-500 hover:text-white">
            <X size={24} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="bg-kala-900 p-4 rounded-lg border border-kala-800">
            <h3 className="font-semibold text-white mb-2">Asset Details</h3>
            <p className="text-sm text-kala-300 break-words"><strong>Name:</strong> {asset.name}</p>
            <p className="text-sm text-kala-400"><strong>Type:</strong> {asset.type} ({asset.size})</p>
            <p className="text-sm text-kala-500 font-mono text-xs mt-1 break-all"><strong>CID:</strong> {asset.cid}</p>
          </div>

          <div className="bg-kala-900 p-4 rounded-lg border border-kala-800">
            <h3 className="font-semibold text-white mb-2">Transaction Details</h3>
             <div className="flex items-center gap-3 mb-2">
                <Network className="w-5 h-5 text-kala-secondary" />
                <div>
                    <p className="text-sm font-bold text-kala-200">Network</p>
                    <p className="text-sm text-kala-300">{networkName || 'Unknown'}</p>
                </div>
            </div>
            {networkName !== 'Amoy' && (
              <div className="bg-yellow-900/30 border border-yellow-500/50 rounded-lg p-4 flex flex-col items-start gap-3 mt-3">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
                  <div className="flex-grow">
                    <p className="text-sm font-semibold text-yellow-200">Incorrect Network</p>
                    <p className="text-xs text-yellow-300 mt-1">
                      This feature requires the Amoy testnet. Please switch your network to proceed.
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => switchNetwork('80002')}
                  className="ml-auto mt-2 flex items-center gap-2 text-xs bg-yellow-500/20 text-yellow-100 font-bold py-2 px-3 rounded-md hover:bg-yellow-500/40 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  Switch to Amoy
                </button>
              </div>
            )}
            <div className="flex items-center gap-3 mt-3">
                <Info className="w-5 h-5 text-kala-secondary" />
                <div>
                    <p className="text-sm font-bold text-kala-200">Estimated Gas Fee</p>
                    <p className="text-sm text-kala-300">~0.01 MATIC (placeholder)</p>
                </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end gap-4">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-kala-800 text-white font-semibold rounded-lg hover:bg-kala-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={networkName !== 'Amoy'}
            className="px-6 py-2 bg-kala-secondary text-white font-bold rounded-lg hover:bg-cyan-400 transition-colors shadow-[0_0_20px_rgba(56,189,248,0.3)] disabled:bg-kala-700 disabled:cursor-not-allowed disabled:shadow-none"
          >
            Confirm Mint
          </button>
        </div>
      </motion.div>
    </div>
  );
};


interface CreativeStudioProps {
  onBack: () => void;
  onBlockUser: () => void;
}

const ItemTypes = {
  TOOL: 'tool',
  RESOURCE: 'resource',
};

// AI Tool Components (from new version)
interface ToolProps {
  name: string;
  icon: React.ElementType;
}

const Tool: React.FC<ToolProps> = ({ name, icon: Icon }) => {
  const [{ isDragging }, drag] = useDrag(() => ({
    type: ItemTypes.TOOL,
    item: { name, icon: Icon },
    collect: (monitor) => ({ isDragging: !!monitor.isDragging() }),
  }));

  return (
    <div
      ref={drag}
      style={{ opacity: isDragging ? 0.5 : 1 }}
      className="flex flex-col items-center justify-center p-4 bg-kala-800 rounded-lg border border-kala-700 hover:bg-kala-700/50 cursor-pointer transition-all duration-200 transform hover:scale-105"
    >
      <Icon className="w-8 h-8 text-kala-secondary mb-2" />
      <span className="text-sm text-center text-slate-300">{name}</span>
    </div>
  );
};

interface CanvasToolProps extends ToolProps {
  id: number;
}

const CanvasTool: React.FC<CanvasToolProps> = ({ id, name, icon: Icon }) => {
  return (
    <div className="flex items-center gap-3 p-3 bg-kala-950 rounded-lg border border-kala-700/50 shadow-md">
      <Icon className="w-6 h-6 text-kala-accent" />
      <span className="text-slate-200 font-medium">{name}</span>
    </div>
  );
};

// Main Component
const CreativeStudio: React.FC<CreativeStudioProps> = ({
  onBack,
  onBlockUser,
}) => {
  const { notify } = useToast();
  const [canvasTools, setCanvasTools] = useState<CanvasToolProps[]>([]);
  const [projectName, setProjectName] = useState('My Awesome Project');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const { isConnected, provider, open, getChainId } = useWallet();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<IPFSAsset | null>(null);
  const [isFractionalizing, setIsFractionalizing] = useState<string | null>(null);


  const [assets, setAssets] = useState<IPFSAsset[]>([
    {
      id: 'asset-1-force-refresh',
      name: 'Album_Artwork_Final.png',
      type: 'Image',
      size: '2.4 MB',
      cid: 'QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco',
      url: '#',
      status: 'Pinned',
      timestamp: '2023-10-14 14:30',
    },
    {
      id: '2',
      name: 'Demo_Track_Master.wav',
      type: 'Audio',
      size: '45 MB',
      cid: 'QmZ4tDuvesjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco',
      url: '#',
      status: 'Minted',
      timestamp: '2023-10-12 09:15',
      tokenId: 1,
      contractAddress: contractAddresses.KalaKrutNFT
    },
  ]);

  const [, drop] = useDrop(() => ({
    accept: ItemTypes.TOOL,
    drop: (item: ToolProps) => {
      const newTool = { ...item, id: Date.now() };
      setCanvasTools((prevTools) => [...prevTools, newTool]);
      notify(`${item.name} added to your canvas!`, 'success');
    },
  }));

  const handleClearCanvas = () => {
    setCanvasTools([]);
    notify('Canvas cleared.', 'info');
  };

  const handleSaveProject = () => {
    notify(`Project "${projectName}" saved successfully!`, 'success');
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      if (checkContentForViolation(files[0].name)) {
        onBlockUser();
        return;
      }
      uploadAndPinAsset(files[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      if (checkContentForViolation(files[0].name)) {
        onBlockUser();
        return;
      }
      uploadAndPinAsset(files[0]);
    }
  };

  const uploadAndPinAsset = async (file: File) => {
    setIsUploading(true);
    notify('Uploading to IPFS...', 'info');
    try {
      const url = await uploadToIPFS(file);
      const newAsset: IPFSAsset = {
        id: Date.now().toString(),
        name: file.name,
        type: file.type.includes('image') ? 'Image' : file.type.includes('audio') ? 'Audio' : 'Document',
        size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
        cid: url.split('/').pop() || '',
        url: url,
        status: 'Pinned',
        timestamp: new Date().toLocaleString(),
      };
      setAssets((prev) => [newAsset, ...prev]);
      notify('File uploaded to IPFS and pinned!', 'success');
    } catch (error: any) {
      notify(`IPFS upload failed: ${error.message}`, 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handleMintRequest = (assetId: string) => {
    const assetToMint = assets.find(a => a.id === assetId);
    if(assetToMint) {
      setSelectedAsset(assetToMint);
      setIsModalOpen(true);
    }
  };
  
  const handleConfirmMint = async () => {
    if (!selectedAsset || !provider) {
      notify('Asset or provider not available', 'error');
      return;
    }

    if (!isConnected) {
      notify('Please connect your wallet to Mint NFTs.', 'warning');
      await open();
      return;
    }
    
    const chainId = getChainId();
    if (chainId !== 80002) {
        notify('Please switch to the Amoy testnet to mint.', 'error');
        return;
    }

    setIsModalOpen(false);
    notify('Minting transaction started...', 'info');

    try {
      const signer = await provider.getSigner();
      const metadata = { name: selectedAsset.name, description: selectedAsset.type, image: selectedAsset.url };
      const metadataBlob = new Blob([JSON.stringify(metadata)], { type: 'application/json' });
      const metadataUrl = await uploadToIPFS(metadataBlob);
      notify('Metadata uploaded to IPFS', 'info');

      const nftContract = new ethers.Contract(contractAddresses.KalaKrutNFT, KalaKrutNFT.abi, signer);
      const userAddress = await signer.getAddress();
      const tx = await nftContract.safeMint(userAddress, metadataUrl);
      const receipt = await tx.wait();
      const event = receipt.events?.find((e: any) => e.event === 'Transfer');
      const tokenId = event?.args?.tokenId.toNumber();


      await fetch('/api/nfts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: userAddress,
          tokenId: tokenId,
          contractAddress: contractAddresses.KalaKrutNFT,
          metadataUrl: metadataUrl
        }),
      });

      setAssets(prev => prev.map(a => a.id === selectedAsset.id ? { ...a, status: 'Minted', tokenId, contractAddress: contractAddresses.KalaKrutNFT } : a));
      notify(`${selectedAsset.name} successfully minted!`, 'success');

    } catch (error: any) {
      console.error("Minting failed:", error);
      notify(`Error minting NFT: ${error.message}`, 'error');
    }

    setSelectedAsset(null);
  };

  const handleFractionalize = async (asset: IPFSAsset) => {
    if (!asset.tokenId || !asset.contractAddress || !provider) {
      notify('NFT data is incomplete for fractionalization.', 'error');
      return;
    }

    setIsFractionalizing(asset.id);
    notify('Starting fractionalization process...', 'info');

    try {
      const signer = await provider.getSigner();
      const factory = new ethers.Contract(contractAddresses.ContractFactory, ContractFactory.abi, signer);
      const tx = await factory.createFractionalizer(
        `${asset.name} Fractions`,
        `FRAC-${asset.name.substring(0, 3).toUpperCase()}`,
        asset.contractAddress,
        asset.tokenId,
        1000 // 1000 Fractions, can be made dynamic
      );
      const receipt = await tx.wait();
      const fractionalizerAddress = receipt.events.find((e: any) => e.event === 'ContractCreated').args.contractAddress;
      notify(`Fractionalizer contract created at: ${fractionalizerAddress}`, 'info');

      const nftContract = new ethers.Contract(asset.contractAddress, KalaKrutNFT.abi, signer);
      const approveTx = await nftContract.approve(fractionalizerAddress, asset.tokenId);
      await approveTx.wait();
      notify('NFT approved for fractionalizer.', 'info');

      const fractionalizer = new ethers.Contract(fractionalizerAddress, Fractionalizer.abi, signer);
      const depositTx = await fractionalizer.depositNFT();
      await depositTx.wait();

      setAssets(prev => prev.map(a => a.id === asset.id ? { ...a, status: 'Fractionalized', fractionalizerAddress } : a));
      notify('NFT successfully fractionalized!', 'success');
    } catch (error: any) {
      console.error("Fractionalization failed:", error);
      notify(`Error fractionalizing NFT: ${error.message}`, 'error');
    }

    setIsFractionalizing(null);
  }

  const tools: ToolProps[] = [
    { name: 'AI Idea Gen', icon: BrainCircuit },
    { name: 'AI Lyricist', icon: Mic },
    { name: 'AI Composer', icon: Music },
    { name: 'AI Storyboard', icon: Film },
    { name: 'AI Art Style', icon: Brush },
    { name: 'AI Enhancer', icon: Sparkles },
    { name: 'Magic Mix', icon: Wand2 },
    { name: 'Asset Search', icon: Search },
  ];

  return (
    <div className="min-h-screen bg-kala-900 text-white p-4 sm:p-6 md:p-8">
      <MintConfirmationModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleConfirmMint}
        asset={selectedAsset}
      />
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4"
        >
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-2 text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                Creative Studio
              </h1>
              <p className="text-slate-400">
                Drag AI tools, upload assets, and build your project.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-kala-500 bg-kala-800 px-3 py-1 rounded-full border border-kala-700">
              <Database className="w-3 h-3" /> Storage Used: 4.2 GB / 10 GB
            </div>
            <button
              onClick={handleSaveProject}
              className="px-4 py-2 bg-kala-secondary text-white rounded-lg font-semibold flex items-center gap-2 hover:bg-kala-secondary/80 transition-colors"
            >
              <Save size={16} />
              Save
            </button>
          </div>
        </motion.div>

        <div className="bg-red-900/20 border border-red-500/30 rounded-xl p-3 flex items-start gap-3 mb-8">
          <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <p className="text-xs text-red-200">{MODERATION_WARNING_TEXT}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            className="lg:col-span-1 bg-kala-950/70 p-6 rounded-xl border border-kala-800 space-y-8"
          >
            <div>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Wand2 className="text-kala-accent" /> AI Toolbox
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-4">
                {tools.map((tool) => (
                  <Tool key={tool.name} name={tool.name} icon={tool.icon} />
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Layers className="text-kala-accent" /> My Resources
              </h2>
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center transition-all relative ${
                  isDragging
                    ? 'border-kala-secondary bg-kala-secondary/10'
                    : 'border-kala-700 bg-kala-800/30 hover:bg-kala-800/50'
                }`}
              >
                {isUploading ? (
                  <div className="text-center">
                    <Loader2 className="w-10 h-10 text-kala-secondary animate-spin mx-auto mb-3" />
                    <p className="text-white font-semibold">
                      Uploading to IPFS...
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="w-12 h-12 bg-kala-800 rounded-full flex items-center justify-center mb-3 text-kala-400">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-white mb-1">
                      Drag & Drop or
                    </h3>
                    <input
                      type="file"
                      id="file-upload"
                      className="sr-only"
                      onChange={handleFileSelect}
                    />
                    <label
                      htmlFor="file-upload"
                      className="text-sm text-kala-secondary font-semibold hover:underline cursor-pointer"
                    >
                      Browse Files
                    </label>
                  </>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {assets.map((asset) => (
                <div
                  key={asset.id}
                  className="p-2.5 bg-kala-900 rounded-lg flex items-center justify-between hover:bg-kala-800/80 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-md ${asset.type === 'Image' ? 'bg-purple-500/20 text-purple-400' : asset.type === 'Audio' ? 'bg-blue-500/20 text-blue-400' : 'bg-gray-700 text-gray-400'}`}
                    >
                      {asset.type === 'Image' ? (
                        <ImageIcon className="w-4 h-4" />
                      ) : asset.type === 'Audio' ? (
                        <Music className="w-4 h-4" />
                      ) : (
                        <FileIcon className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-white font-medium text-sm leading-tight">
                        {asset.name}
                      </h4>
                      <p className="text-xs text-kala-500 mt-0.5">
                        {asset.size}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                     <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          asset.status === 'Minted' ? 'bg-green-500/10 text-green-400 border-green-500/20' : 
                          asset.status === 'Fractionalized' ? 'bg-teal-500/10 text-teal-400 border-teal-500/20' : 
                          'bg-blue-500/10 text-blue-400 border-blue-500/20'}`}
                      >
                        {asset.status.toUpperCase()}
                      </span>
                    {asset.status === 'Pinned' && (
                      <button
                        onClick={() => handleMintRequest(asset.id)}
                        className={`text-xs text-white font-bold px-2 py-1 rounded transition-colors flex items-center gap-1 ${isConnected ? 'bg-kala-secondary hover:bg-cyan-400' : 'bg-kala-500 hover:bg-kala-400'}`}
                      >
                        {!isConnected && <Wallet className="w-3 h-3" />} Mint
                      </button>
                    )}
                    {asset.status === 'Minted' && (
                       <button
                        onClick={() => handleFractionalize(asset)}
                        disabled={isFractionalizing === asset.id}
                        className="text-xs text-white font-bold px-2 py-1 rounded transition-colors flex items-center gap-1 bg-kala-accent hover:bg-orange-400 disabled:bg-kala-700"
                      >
                        {isFractionalizing === asset.id ? 
                          <Loader2 className="w-3 h-3 animate-spin" /> : 
                          <GitCommit className="w-3 h-3" />
                        }
                        Fractionalize
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* --- Right Column: Main Canvas & Output --- */}
          <motion.div
            ref={drop}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-2 bg-kala-950/70 p-6 rounded-xl border border-kala-800 min-h-[500px] flex flex-col"
          >
            <div className="flex justify-between items-center mb-4">
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="bg-transparent text-2xl font-bold text-white border-none focus:ring-0 p-0"
              />
              <button
                onClick={handleClearCanvas}
                className="text-slate-400 hover:text-red-500 transition-colors flex items-center gap-2 text-sm font-medium"
              >
                <Trash2 size={14} />
                Clear Canvas
              </button>
            </div>

            <div className="flex-grow p-4 bg-kala-900 rounded-lg border-2 border-dashed border-kala-800/80 relative">
              {canvasTools.length === 0 ? (
                <div className="absolute inset-0 flex flex-col justify-center items-center text-center pointer-events-none">
                  <div className="w-16 h-16 rounded-full bg-kala-800 flex items-center justify-center mb-4">
                    <PlusCircle className="w-8 h-8 text-kala-700" />
                  </div>
                  <p className="text-slate-400 font-semibold">
                    Drag AI tools here to start
                  </p>
                  <p className="text-sm text-slate-500">
                    Combine AI modules to build your creative workflow
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {canvasTools.map((tool) => (
                    <CanvasTool key={tool.id} {...tool} />
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6">
              <h3 className="font-bold text-lg mb-2 flex items-center gap-2">
                <Sparkles size={16} className="text-kala-accent" /> AI Output
              </h3>
              <div className="p-4 h-32 bg-kala-900 rounded-lg text-slate-400 text-sm overflow-y-auto font-mono border border-kala-800">
                <p className="flex items-center gap-2">
                  <CheckCircle size={14} className="text-green-500" /> Awaiting
                  instructions. Drag in a tool to begin.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

const CreativeStudioWrapper = (props: CreativeStudioProps) => (
  <DndProvider backend={HTML5Backend}>
    <CreativeStudio {...props} />
  </DndProvider>
);

export default CreativeStudioWrapper;
