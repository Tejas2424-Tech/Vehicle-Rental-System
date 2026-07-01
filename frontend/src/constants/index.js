export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

// Google Maps JavaScript API key. When empty, the live-tracking map renders a
// non-interactive placeholder fallback instead of real map tiles.
export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
// Default map center (geographic centre of India) used until a GPS fix arrives.
export const DEFAULT_MAP_CENTER = { lat: 22.5937, lng: 78.9629 }

export const VEHICLE_CATEGORIES = [
  { value: 'pickup_truck', label: 'Pickup Truck', icon: '🚛', description: 'Small to medium cargo' },
  { value: 'mini_truck', label: 'Mini Truck', icon: '🚚', description: 'Up to 2 tons' },
  { value: 'tata_ace', label: 'Tata Ace', icon: '🚐', description: 'Last-mile delivery' },
  { value: 'container_truck', label: 'Container Truck', icon: '🚛', description: '10-20 tons' },
  { value: 'trailer', label: 'Trailer', icon: '🚛', description: '20-40 tons heavy duty' },
  { value: 'tempo_traveller', label: 'Tempo Traveller', icon: '🚐', description: '9-15 seater' },
  { value: 'bus', label: 'Bus', icon: '🚌', description: 'Group transportation' },
  { value: 'crane', label: 'Crane', icon: '🏗️', description: 'Heavy lifting & construction' },
  { value: 'tipper', label: 'Tipper', icon: '🚛', description: 'Sand, gravel, construction' },
  { value: 'excavator', label: 'Excavator', icon: '🚜', description: 'Earthmoving & digging' },
  { value: 'flatbed', label: 'Flatbed', icon: '🚛', description: 'Oversized cargo' },
  { value: 'tanker', label: 'Tanker', icon: '🚒', description: 'Liquids & chemicals' },
  { value: 'refrigerated', label: 'Reefer Truck', icon: '❄️', description: 'Cold chain logistics' },
]

export const FUEL_TYPES = [
  { value: 'diesel', label: 'Diesel' },
  { value: 'petrol', label: 'Petrol' },
  { value: 'cng', label: 'CNG' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
]

export const USER_ROLES = {
  CUSTOMER: 'customer',
  FLEET_OWNER: 'fleet_owner',
  DRIVER: 'driver',
  BUSINESS: 'business',
  ADMIN: 'admin',
  SUPER_ADMIN: 'super_admin',
}

export const BOOKING_STATUS = {
  PENDING: { value: 'pending', label: 'Pending', color: 'yellow' },
  APPROVED: { value: 'approved', label: 'Approved', color: 'blue' },
  DRIVER_ASSIGNED: { value: 'driver_assigned', label: 'Driver Assigned', color: 'purple' },
  IN_PROGRESS: { value: 'in_progress', label: 'In Progress', color: 'green' },
  COMPLETED: { value: 'completed', label: 'Completed', color: 'gray' },
  CANCELLED: { value: 'cancelled', label: 'Cancelled', color: 'red' },
  REJECTED: { value: 'rejected', label: 'Rejected', color: 'red' },
}

export const TRIP_STATUS = {
  ASSIGNED: { value: 'assigned', label: 'Assigned', step: 1 },
  ACCEPTED: { value: 'accepted', label: 'Accepted', step: 2 },
  STARTED: { value: 'started', label: 'Started', step: 3 },
  PICKUP_REACHED: { value: 'pickup_reached', label: 'Pickup Reached', step: 4 },
  IN_TRANSIT: { value: 'in_transit', label: 'In Transit', step: 5 },
  DELIVERED: { value: 'delivered', label: 'Delivered', step: 6 },
  COMPLETED: { value: 'completed', label: 'Completed', step: 7 },
}

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand',
  'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur',
  'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Puducherry',
]

export const MAJOR_CITIES = [
  'Mumbai', 'Delhi', 'Bangalore', 'Hyderabad', 'Ahmedabad',
  'Chennai', 'Kolkata', 'Surat', 'Pune', 'Jaipur',
  'Lucknow', 'Kanpur', 'Nagpur', 'Indore', 'Thane',
  'Bhopal', 'Visakhapatnam', 'Patna', 'Vadodara', 'Ghaziabad',
  'Ludhiana', 'Agra', 'Nashik', 'Meerut', 'Rajkot',
]

export const PLATFORM_STATS = {
  vehicles: '12,500+',
  fleetOwners: '3,200+',
  cities: '150+',
  completedRentals: '85,000+',
}
