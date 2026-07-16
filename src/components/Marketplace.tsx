import React, { useEffect, useState } from 'react';
import { MarketplaceItem, UserRole, MarketplaceItemStatus, MarketplaceOrder } from '../types'; // UPDATED: Import MarketplaceOrder
import { useData } from '../contexts/DataContext';
import {
  ShoppingBag,
  Clock,
  Search,
  X,
  Plus,
  ShieldAlert,
  UploadCloud,
  MessageCircle,
  Tag,
  AlertCircle,
  MoreVertical,
  Edit,
  Trash2,
  History // ADDED: Icon for My Orders button
} from 'lucide-react';
import PaymentGateway from '../components/PaymentGateway';
import {
  checkContentForViolation,
  MODERATION_WARNING_TEXT,
} from '../services/moderationService';
import { useToast } from '../contexts/ToastContext';
import { API_BASE_URL } from '@/config';

// NOTE: All existing mock data is preserved exactly as it was.

interface MarketplaceProps {
  onBlockUser: () => void;
  onChat: (seller: { name: string; avatar: string }) => void;
  currentUserRole: UserRole;
  currentUserId: string;
}

type ItemFormData = {
  title: string;
  description: string;
  price: string;
  type: 'NFT' | 'Physical Art' | 'Ticket' | 'Instrument' | 'Equipment';
  quantity: string;
};

const Marketplace: React.FC<MarketplaceProps> = ({
  onBlockUser,
  onChat,
  currentUserRole,
  currentUserId,
}) => {

  const MOCK_MARKETPLACE_ITEMS: MarketplaceItem[] = [
    {
      id: 'm1',
      title: 'Cyberpunk Guitar (Limited Ed.)',
      description: 'A one-of-a-kind, custom-built guitar with neon inlays and a built-in pre-amp. Only 10 were ever made.',
      price: 800,
      currency: 'USDC',
      type: 'Instrument',
      image: 'https://images.unsplash.com/photo-1550291652-6ea9114a47b1?q=80&w=2070&auto=format&fit=crop',
      status: MarketplaceItemStatus.APPROVED,
      quantity: 1,
      sellerId: currentUserId, 
      seller: { name: 'You (SynthWave)', avatar: 'https://i.pravatar.cc/50?u=seller1' },
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      isAuction: false,
      condition: 'New',
    },
    {
      id: 'm2',
      title: 'KalaKrut Founders NFT #42',
      description: 'A rare NFT from the genesis collection. Holder benefits include governance rights and a share of platform fees.',
      price: 10,
      currency: 'ETH',
      type: 'NFT',
      image: 'https://images.unsplash.com/photo-1639762681057-408e52192e50?q=80&w=1932&auto=format&fit=crop',
      status: MarketplaceItemStatus.APPROVED,
      quantity: 1,
      sellerId: 'user-001',
      seller: { name: 'DAO Treasury', avatar: 'https://i.pravatar.cc/50?u=seller4' },
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      isAuction: true,
      endTime: '1d 12h',
      condition: 'Digital',
    },
    {
      id: 'm3',
      title: 'Signed "Chromatic Dreams" Vinyl',
      description: 'Limited edition vinyl record of the album "Chromatic Dreams" by The Virtualists, signed by the full band.',
      price: 95,
      currency: 'USD',
      type: 'Physical Art',
      image: 'https://images.unsplash.com/photo-1585160229419-a09e1f753c12?q=80&w=1887&auto=format&fit=crop',
      status: MarketplaceItemStatus.APPROVED,
      quantity: 25,
      sellerId: 'user-456',
      seller: { name: 'The Virtualists', avatar: 'https://i.pravatar.cc/50?u=seller2' },
      createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 1).toISOString(),
      isAuction: false,
      condition: 'New',
    },
    {
      id: 'm4',
      title: 'Backstage Pass: SYNTHETICA Live',
      description: 'Exclusive backstage pass for the SYNTHETICA concert. Meet the artists and get a behind-the-scenes look.',
      price: 1.2,
      currency: 'ETH',
      type: 'Ticket',
      image: 'https://images.unsplash.com/photo-1574025133379-b1329a43f3c9?q=80&w=2070&auto=format&fit=crop',
      status: MarketplaceItemStatus.SOLD,
      quantity: 0,
      sellerId: 'user-789',
      seller: { name: 'SYNTHETICA Events', avatar: 'https://i.pravatar.cc/50?u=seller3' },
      createdAt: new Date(Date.now() - 86400000 * 10).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      isAuction: false,
      condition: 'Digital',
    },
  ];

  // ADDED: Mock data for the "My Orders" view to ensure stability.
  const MOCK_MY_ORDERS: MarketplaceOrder[] = [
    {
      id: 'order1',
      buyerId: currentUserId,
      item: MOCK_MARKETPLACE_ITEMS[3],
      quantity: 1,
      priceAtPurchase: MOCK_MARKETPLACE_ITEMS[3].price,
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'order2',
      buyerId: 'user-xyz',
      item: MOCK_MARKETPLACE_ITEMS[0],
      quantity: 1,
      priceAtPurchase: MOCK_MARKETPLACE_ITEMS[0].price,
      status: 'COMPLETED',
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
      updatedAt: new Date(Date.now() - 86400000 * 4).toISOString(),
    }
  ];

  const [marketItems, setMarketItems] = useState<MarketplaceItem[]>(MOCK_MARKETPLACE_ITEMS);
  const [myOrders, setMyOrders] = useState<MarketplaceOrder[]>(MOCK_MY_ORDERS); // ADDED: State for orders, initialized with mock data.
  const { notify } = useToast();
  const [view, setView] = useState('marketplace'); // ADDED: State to toggle between marketplace and orders view.
  const [filter, setFilter] = useState('All');
  const [viewingItem, setViewingItem] = useState<MarketplaceItem | null>(null);
  const [buyingItem, setBuyingItem] = useState<MarketplaceItem | null>(null);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<MarketplaceItem | null>(null);
  
  const [formData, setFormData] = useState<ItemFormData>({
    title: '',
    description: '',
    price: '',
    type: 'Physical Art',
    quantity: '1',
  });

  // --- API & LOCAL HANDLERS ---

  const handleSaveItem = async () => {
    // This function is unchanged and continues to work as before.
    if (!formData.title || !formData.price || !formData.quantity) {
      notify('Title, price, and quantity are required.', 'error');
      return;
    }
    if (checkContentForViolation(formData.title) || checkContentForViolation(formData.description)) {
      onBlockUser();
      closeModal();
      return;
    }
    const isEditing = editingItem !== null;
    const url = isEditing ? `${API_BASE_URL}/api/marketplace-items/${editingItem.id}` : `${API_BASE_URL}/api/marketplace-items`;
    const method = isEditing ? 'PUT' : 'POST';
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...formData,
          price: parseFloat(formData.price),
          quantity: parseInt(formData.quantity, 10),
        }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to ${isEditing ? 'update' : 'create'} item.`);
      }
      const savedItem: MarketplaceItem = await response.json();
      if (isEditing) {
        setMarketItems(marketItems.map(item => item.id === savedItem.id ? savedItem : item));
        notify('Item updated successfully! It may require re-approval.', 'success');
      } else {
        setMarketItems([savedItem, ...marketItems]);
        notify('Item listed successfully! It is now pending review.', 'success');
      }
      closeModal();
    } catch (err: any) {
      console.error(err);
      notify(err.message, 'error');
    }
  };
  
  const handleDeleteItem = async (itemId: string) => {
    // This function is unchanged and continues to work as before.
    if (!window.confirm('Are you sure you want to permanently delete this item?')) return;
    try {
      const response = await fetch(`${API_BASE_URL}/api/marketplace-items/${itemId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to delete the item.');
      }
      setMarketItems(marketItems.filter(item => item.id !== itemId));
      notify(`Item deleted successfully.`, 'success');
      setActiveDropdown(null);
      if (viewingItem?.id === itemId) {
        setViewingItem(null);
      }
    } catch (err: any) {
      console.error(err);
      notify(err.message, 'error');
    }
  }

  const handlePurchase = async (itemId: string, quantity: number) => {
    // UPDATED: This function now updates both items and orders state locally.
    const itemToBuy = marketItems.find(item => item.id === itemId);
    if (!itemToBuy) return;

    // 1. Update the item in the marketplace list
    setMarketItems(prevItems => prevItems.map(item => {
        if (item.id === itemId) {
            const newQuantity = item.quantity - quantity;
            return {
                ...item,
                quantity: newQuantity,
                status: newQuantity === 0 ? MarketplaceItemStatus.SOLD : item.status,
            };
        }
        return item;
    }));

    // 2. Create a new order object and add it to the 'My Orders' list
    const newOrder: MarketplaceOrder = {
      id: `order-${Date.now()}`,
      buyerId: currentUserId,
      item: itemToBuy,
      quantity: quantity,
      priceAtPurchase: itemToBuy.price,
      status: 'COMPLETED',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setMyOrders(prevOrders => [newOrder, ...prevOrders]);

    notify('Purchase successful! View it in \'My Orders\'.', 'success');
    setBuyingItem(null);
  };

  // --- MODAL AND UI HANDLERS ---

  const closeModal = () => {
    setIsListModalOpen(false);
    setEditingItem(null);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({ title: '', description: '', price: '', type: 'Physical Art', quantity: '1' });
    setIsListModalOpen(true);
  };
  
  const openEditModal = (item: MarketplaceItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      description: item.description || '',
      price: String(item.price),
      type: item.type,
      quantity: String(item.quantity),
    });
    setIsListModalOpen(true);
    setActiveDropdown(null);
  };

  const handleChat = (item: MarketplaceItem) => {
    onChat({ name: item.seller.name, avatar: item.seller.avatar || '' });
  };

  const filters = [ 'All', 'NFT', 'Physical Art', 'Instrument', 'Ticket', 'Equipment' ];
  
  const displayedItems = filter === 'All'
      ? marketItems.filter(item => item.status === MarketplaceItemStatus.APPROVED)
      : marketItems.filter((i) => i.type === filter && i.status === MarketplaceItemStatus.APPROVED);

  // ADDED: Logic to separate orders into purchases and sales.
  const mySales = myOrders.filter(order => order.item.sellerId === currentUserId);
  const myPurchases = myOrders.filter(order => order.buyerId === currentUserId);

  return (
    <div className="space-y-6 relative" onClick={() => activeDropdown && setActiveDropdown(null)}>
      {/* --- HEADER & VIEW TOGGLE --- */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2"><ShoppingBag className="text-kala-secondary" /> Marketplace</h2>
        </div>
        {/* ADDED: Buttons to toggle between Store and My Orders view. */}
        <div className="flex items-center gap-2">
          <button onClick={() => setView('marketplace')} className={`px-4 py-2 rounded-lg font-bold text-sm ${view === 'marketplace' ? 'bg-kala-secondary text-kala-900' : 'bg-kala-800 text-kala-300'}`}>Store</button>
          <button onClick={() => setView('orders')} className={`px-4 py-2 rounded-lg font-bold text-sm ${view === 'orders' ? 'bg-kala-secondary text-kala-900' : 'bg-kala-800 text-kala-300'} flex items-center gap-2`}><History className="w-4 h-4"/>My Orders</button>
          <button onClick={openCreateModal} className="bg-green-500 text-white font-bold px-4 py-2 rounded-lg hover:bg-green-600 transition-colors flex items-center gap-2"><Plus className="w-4 h-4" /> List Item</button>
        </div>
      </div>

      {/* --- MAIN CONTENT AREA: Conditionally render marketplace or orders view --- */}
      {view === 'marketplace' ? (
        <>
          {/* Search & Filter Bar (Unchanged) */}
          <div className="bg-kala-800/30 border border-kala-700 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-center">
              <div className="relative w-full md:w-96">
                  <Search className="absolute left-3 top-2.5 w-4 h-4 text-kala-500" />
                  <input type="text" placeholder="Search..." className="w-full bg-kala-900 border border-kala-700 rounded-lg pl-10 pr-4 py-2 text-white focus:ring-1 focus:ring-kala-secondary outline-none" />
              </div>
              <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
                  {filters.map((f) => <button key={f} onClick={() => setFilter(f)} className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${filter === f ? 'bg-kala-700 text-white' : 'bg-kala-900 text-kala-400 hover:bg-kala-800'}`}>{f}</button>)}
              </div>
          </div>
          {/* Items Grid (Unchanged) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayedItems.map((item) => {
              const canManage = currentUserRole === UserRole.SYSTEM_ADMIN_LIVE || currentUserRole === UserRole.ADMIN || item.sellerId === currentUserId;
              return (
                <div key={item.id} className="bg-kala-800/50 border border-kala-700 rounded-xl overflow-hidden group flex flex-col">
                  <div className="relative h-48 overflow-hidden" onClick={() => setViewingItem(item)}>
                    <img src={item.image || 'https://via.placeholder.com/400'} alt={item.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110 cursor-pointer" />
                    <div className="absolute top-3 right-3 bg-black/60 backdrop-blur px-2 py-1 rounded text-xs text-white font-bold">{item.type}</div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setViewingItem(item)}>
                            <img src={item.seller.avatar || 'https://via.placeholder.com/50'} alt={item.seller.name} className="w-5 h-5 rounded-full"/>
                            <span className="text-xs text-kala-300 truncate max-w-[80px]">{item.seller.name}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            <button onClick={(e) => { e.stopPropagation(); handleChat(item); }} className="text-kala-400 hover:text-white p-1" title="Chat"><MessageCircle className="w-4 h-4" /></button>
                            {canManage && (
                                <div className="relative">
                                <button onClick={(e) => { e.stopPropagation(); setActiveDropdown(activeDropdown === item.id ? null : item.id); }} className="text-kala-400 hover:text-white p-1"><MoreVertical className="w-4 h-4" /></button>
                                {activeDropdown === item.id && (
                                    <div className="absolute right-0 mt-2 w-36 bg-kala-800 border border-kala-700 rounded-md shadow-lg z-20 py-1" onClick={e => e.stopPropagation()}>
                                    <button onClick={() => openEditModal(item)} className="w-full text-left px-3 py-1.5 text-sm text-kala-300 hover:bg-kala-700 flex items-center gap-2"><Edit className="w-3 h-3" /> Edit</button>
                                    <button onClick={() => handleDeleteItem(item.id)} className="w-full text-left px-3 py-1.5 text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2"><Trash2 className="w-3 h-3" /> Delete</button>
                                    </div>
                                )}
                                </div>
                            )}
                        </div>
                    </div>
                    <h3 className="font-bold text-slate-100 mb-1 truncate cursor-pointer" onClick={() => setViewingItem(item)}>{item.title}</h3>
                    <div className="mt-auto pt-3 border-t border-kala-700/50 flex items-center justify-between">
                        <div>
                            <p className="text-[10px] text-kala-400 uppercase">Price</p>
                            <p className="text-lg font-mono font-bold text-kala-secondary">{item.price} {item.currency}</p>
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); setBuyingItem(item); }} className="px-3 py-2 rounded-lg bg-kala-secondary text-kala-900 hover:bg-cyan-400 font-bold text-xs" disabled={item.quantity === 0 || item.status === 'SOLD'}>
                            {item.status === 'SOLD' ? 'Sold Out' : 'Buy'}
                        </button>
                    </div>
                  </div>
                </div>
            )})}
          </div>
        </>
      ) : (
        // ADDED: This new component is rendered when the view state is 'orders'.
        <OrdersView purchases={myPurchases} sales={mySales} />
      )}

      {/* MODALS: All modals and their handlers are preserved. */}
      {viewingItem && <ItemDetailModal item={viewingItem} onClose={() => setViewingItem(null)} onEdit={openEditModal} onDelete={handleDeleteItem} onBuy={setBuyingItem} onChat={handleChat} currentUserId={currentUserId} currentUserRole={currentUserRole} />}
      {buyingItem && <PaymentGateway itemId={buyingItem.id} amount={buyingItem.price} currency={buyingItem.currency} itemDescription={buyingItem.title} onSuccess={() => handlePurchase(buyingItem.id, 1)} onCancel={() => setBuyingItem(null)} />}
      {isListModalOpen && <ListModal formData={formData} setFormData={setFormData} closeModal={closeModal} handleSaveItem={handleSaveItem} editingItem={editingItem} filters={filters} />}
    </div>
  );
};

// --- SUB-COMPONENTS (All are unchanged, with new ones added below) ---

const ItemDetailModal = ({ item, onClose, onEdit, onDelete, onBuy, onChat, currentUserId, currentUserRole } : any) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-kala-900 border border-kala-700 rounded-2xl w-full max-w-3xl shadow-2xl flex flex-col md:flex-row max-h-[90vh]" onClick={e => e.stopPropagation()}>
        <div className="w-full md:w-1/2 h-64 md:h-auto bg-black relative"><img src={item.image || 'https://via.placeholder.com/800'} alt={item.title} className="w-full h-full object-cover"/></div>
        <div className="w-full md:w-1/2 flex flex-col p-6 overflow-y-auto">
          <div className="flex justify-between items-start mb-4">
            <h2 className="text-2xl font-bold text-white leading-tight">{item.title}</h2>
            <button onClick={onClose} className="text-kala-400 hover:text-white"><X className="w-6 h-6" /></button>
          </div>
          <div className="flex items-center justify-between gap-2 mb-6">
            <span className="text-3xl font-mono font-bold text-kala-secondary">{item.price} {item.currency}</span>
            <span className="px-3 py-1 rounded bg-kala-800 text-kala-300 text-sm border border-kala-700">{item.quantity} Available</span>
          </div>
          <div className="space-y-4 flex-1">
            {item.description && <p className="text-slate-300 text-sm leading-relaxed whitespace-pre-line">{item.description}</p>}
          </div>
          <div className="mt-8 pt-6 border-t border-kala-800 flex gap-4">
            <button onClick={() => { onClose(); onChat(item); }} className="flex-1 py-3 bg-kala-800 hover:bg-kala-700 text-white font-bold rounded-xl border border-kala-600">Chat Seller</button>
            <button onClick={() => { onClose(); onBuy(item); }} className="flex-1 py-3 bg-kala-secondary hover:bg-cyan-400 text-kala-900 font-bold rounded-xl" disabled={item.quantity === 0 || item.status === 'SOLD'}>{item.status === 'SOLD' ? 'Sold Out' : 'Buy Now'}</button>
          </div>
        </div>
      </div>
    </div>
);

const ListModal = ({ formData, setFormData, closeModal, handleSaveItem, editingItem, filters }: any) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={closeModal}>
    <div className="bg-kala-900 border border-kala-700 rounded-2xl w-full max-w-lg shadow-2xl" onClick={e => e.stopPropagation()}>
      <div className="p-4 bg-kala-800 border-b border-kala-700 flex justify-between items-center">
        <h3 className="text-white font-bold">{editingItem ? 'Edit Item' : 'List New Item'}</h3>
        <button onClick={closeModal} className="text-kala-400 hover:text-white"><X className="w-5 h-5" /></button>
      </div>
      <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
        <p className="text-xs text-red-200 bg-red-900/20 p-3 rounded-lg border border-red-500/30">{MODERATION_WARNING_TEXT} Items are reviewed before appearing publicly.</p>
        <input type="text" value={formData.title} onChange={(e) => setFormData({...formData, title: e.target.value})} className="w-full bg-kala-800 border-kala-700 rounded-lg p-2 text-white" placeholder="Item Title"/>
        <textarea value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="w-full bg-kala-800 border-kala-700 rounded-lg p-2 text-white" placeholder="Item Description" rows={4}/>
        <div className="grid grid-cols-2 gap-4">
          <input type="number" value={formData.price} onChange={(e) => setFormData({...formData, price: e.target.value})} className="w-full bg-kala-800 border-kala-700 rounded-lg p-2 text-white" placeholder="Price (USD)"/>
          <select value={formData.type} onChange={(e) => setFormData({...formData, type: e.target.value})} className="w-full bg-kala-800 border-kala-700 rounded-lg p-2 text-white">
              {filters.filter(f => f !== 'All').map(f => <option key={f}>{f}</option>)}
          </select>
          <input type="number" value={formData.quantity} onChange={(e) => setFormData({...formData, quantity: e.target.value})} className="w-full bg-kala-800 border-kala-700 rounded-lg p-2 text-white" placeholder="Quantity" min="1"/>
        </div>
        <button onClick={handleSaveItem} className="w-full py-3 bg-kala-secondary text-kala-900 font-bold rounded-xl">{editingItem ? 'Save Changes' : 'Publish Listing'}</button>
      </div>
    </div>
  </div>
);

// --- NEW SUB-COMPONENTS (Purely Additive) ---

const OrdersView = ({ purchases, sales }: { purchases: MarketplaceOrder[], sales: MarketplaceOrder[] }) => (
  <div className="bg-kala-800/30 border border-kala-700 rounded-xl p-4 md:p-6">
    <h3 className="font-bold text-white text-lg mb-4">Order History</h3>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div>
        <h4 className="font-bold text-kala-secondary mb-3">My Purchases ({purchases.length})</h4>
        <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
          {purchases.length > 0 ? purchases.map(order => <OrderCard key={order.id} order={order} perspective="buyer" />) : <p className="text-sm text-kala-400">You haven't purchased any items yet.</p>}
        </div>
      </div>
      <div>
        <h4 className="font-bold text-kala-secondary mb-3">My Sales ({sales.length})</h4>
        <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {sales.length > 0 ? sales.map(order => <OrderCard key={order.id} order={order} perspective="seller" />) : <p className="text-sm text-kala-400">You haven't sold any items yet.</p>}
        </div>
      </div>
    </div>
  </div>
);

const OrderCard = ({ order, perspective }: { order: MarketplaceOrder, perspective: 'buyer' | 'seller' }) => (
  <div className="bg-kala-900/50 p-3 rounded-lg border border-kala-700 flex items-center gap-4">
    <img src={order.item.image || 'https://via.placeholder.com/100'} alt={order.item.title} className="w-12 h-12 rounded-md object-cover" />
    <div className="flex-1">
      <p className="font-bold text-sm text-white truncate">{order.item.title}</p>
      <p className="text-xs text-kala-400">
        {perspective === 'buyer' ? `Bought from ${order.item.seller.name}` : `Sold to ${order.buyer?.name || 'a user'}`}
      </p>
    </div>
    <div className="text-right">
        <p className="font-mono font-bold text-sm text-kala-secondary">{order.priceAtPurchase} {order.item.currency}</p>
        <p className="text-xs text-kala-500">{new Date(order.createdAt).toLocaleDateString()}</p>
    </div>
  </div>
);


export default Marketplace;
