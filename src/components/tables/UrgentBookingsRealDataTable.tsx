
import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';

interface UrgentBookingsRealDataTableProps {
  currentUserRole: string;
  currentUserId: string;
}

const UrgentBookingsRealDataTable: React.FC<UrgentBookingsRealDataTableProps> = ({ currentUserRole, currentUserId }) => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const [useMockData, setUseMockData] = useState(false);
  const bookingsPerPage = 5;

  const isAdmin = currentUserRole === 'ADMIN' || currentUserRole === 'SYSTEM_ADMIN_LIVE';

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);
      let endpoint = useMockData ? '/api/urgent-bookings.json' : '/api/urgent-bookings';
      if (!isAdmin && !useMockData) {
        endpoint += `?userId=${currentUserId}`;
      }

      try {
        const response = await fetch(endpoint);
        if (!response.ok) {
          throw new Error(`Failed to fetch from ${endpoint}`);
        }
        const data = await response.json();
        setBookings(data);
      } catch (err: any) {
        setError(err.message);
      }
      setIsLoading(false);
    };

    fetchData();
  }, [useMockData, isAdmin, currentUserId]);

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;

    try {
      const response = await fetch(`/api/urgent-bookings/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error('Failed to delete booking');
      }
      setBookings(bookings.filter((booking) => booking.id !== id));
    } catch (err: any) {
      setError(err.message);
    }
  };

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

  const filteredBookings = bookings.filter((booking) =>
    Object.values(booking).some((value) =>
      String(value).toLowerCase().includes(filter.toLowerCase())
    )
  );

  const paginatedBookings = filteredBookings.slice(
    (page - 1) * bookingsPerPage,
    page * bookingsPerPage
  );

  return (
    <div className="bg-gray-800 p-4 rounded-lg">
      <div className="flex justify-between mb-4">
        <input
          type="text"
          placeholder="Filter bookings..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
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
      <div className="flex justify-between mt-4">
        <button
          onClick={() => setPage(page - 1)}
          disabled={page === 1}
          className="bg-gray-600 p-2 rounded disabled:opacity-50"
        >
          Previous
        </button>
        <span>Page {page}</span>
        <button
          onClick={() => setPage(page + 1)}
          disabled={paginatedBookings.length < bookingsPerPage}
          className="bg-gray-600 p-2 rounded disabled:opacity-50"
        >
          Next
        </button>
      </div>
    </div>
  );
};

export default UrgentBookingsRealDataTable;
