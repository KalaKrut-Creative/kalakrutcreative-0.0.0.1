
import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { DataTablePagination } from './DataTablePagination';

// SURGICAL FIX: Import the mock data file directly.
import mockUrgentBookings from '../../../public/api/urgent-bookings.json';

interface UrgentBookingsRealDataTableProps {
  currentUserRole: string;
  currentUserId: string;
}

const UrgentBookingsRealDataTable: React.FC<UrgentBookingsRealDataTableProps> = ({ currentUserRole, currentUserId }) => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [useMockData, setUseMockData] = useState(false);
  
  // State for pagination is preserved.
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(5);

  const isAdmin = currentUserRole === 'ADMIN' || currentUserRole === 'SYSTEM_ADMIN_LIVE';

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      // SURGICAL FIX: Use the imported mock data when useMockData is true.
      if (useMockData) {
        setBookings(mockUrgentBookings);
        setIsLoading(false);
        setPageIndex(0);
        return;
      }

      let endpoint = '/api/urgent-bookings';
      if (!isAdmin && currentUserId) {
        endpoint += `?userId=${currentUserId}`;
      }

      try {
        const response = await fetch(endpoint);
        if (!response.ok) {
          throw new Error(`Failed to fetch from ${endpoint}`);
        }
        const data = await response.json();
        setBookings(data);
        setPageIndex(0); // Reset to first page on new data
      } catch (err: any) {
        setError(err.message);
        // Fallback to mock data on API error
        setBookings(mockUrgentBookings);
      }
      setIsLoading(false);
    };

    if ((!isAdmin && currentUserId) || isAdmin || useMockData) {
      fetchData();
    }
  }, [useMockData, isAdmin, currentUserId]);

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;

    const originalBookings = [...bookings];
    setBookings(bookings.filter((booking) => booking.id !== id));

    try {
      const response = await fetch(`/api/urgent-bookings/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        setBookings(originalBookings);
        throw new Error('Failed to delete booking');
      }
    } catch (err: any) {
      setError(err.message);
      setBookings(originalBookings);
    }
  };

  const filteredBookings = bookings.filter((booking) =>
    Object.values(booking).some((value) =>
      String(value).toLowerCase().includes(filter.toLowerCase())
    )
  );

  const pageCount = Math.ceil(filteredBookings.length / pageSize);
  
  const paginatedBookings = filteredBookings.slice(
    pageIndex * pageSize,
    (pageIndex + 1) * pageSize
  );

  const downloadAsCSV = () => {
    if (paginatedBookings.length === 0) return;
    const headers = Object.keys(paginatedBookings[0]);
    const csvContent = [
      headers.join(','),
      ...paginatedBookings.map(row =>
        headers.map(header =>
          `"${String(row[header]).replace(/"/g, '""')}"`
        ).join(',')
      )
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'urgent-bookings.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="bg-gray-800 p-4 rounded-lg">
      <div className="flex justify-between mb-4">
        <input
          type="text"
          placeholder="Filter bookings..."
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value)
            setPageIndex(0)
          }}
          className="bg-gray-700 text-white p-2 rounded"
        />
        <div>
          <button
            onClick={downloadAsCSV}
            className="bg-green-500 text-white p-2 rounded mr-2"
          >
            Download Data
          </button>
          <button
            onClick={() => setUseMockData(!useMockData)}
            className="bg-blue-500 text-white p-2 rounded"
          >
            {useMockData ? 'Use Real Data' : 'Use Mock Data'}
          </button>
        </div>
      </div>
      {isLoading ? (
        <p>Loading...</p>
      ) : error ? (
        <p className="text-red-500">{error}</p>
      ) : (
        <table className="w-full text-left">
          <thead>
            <tr className="bg-gray-700">
              <th className="p-2">Artist Name</th>
              <th className="p-2">Event Type</th>
              <th className="p-2">Event Date</th>
              <th className="p-2">Venue</th>
              <th className="p-2">Budget</th>
              {isAdmin && <th className="p-2">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {paginatedBookings.map((booking) => (
              <tr key={booking.id} className="border-b border-gray-700">
                <td className="p-2">{booking.artistName}</td>
                <td className="p-2">{booking.eventType}</td>
                <td className="p-2">{format(new Date(booking.eventDate), 'PPP')}</td>
                <td className="p-2">{booking.venue}</td>
                <td className="p-2">${booking.budget}</td>
                {isAdmin && (
                  <td className="p-2">
                    <button
                      onClick={() => handleDelete(booking.id)}
                      className="bg-red-500 text-white p-1 rounded"
                    >
                      Delete
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <DataTablePagination 
        pageIndex={pageIndex}
        pageCount={pageCount}
        pageSize={pageSize}
        setPageIndex={setPageIndex}
        setPageSize={setPageSize}
      />
    </div>
  );
};

export default UrgentBookingsRealDataTable;
