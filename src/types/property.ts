export interface Property {
  id: string;
  title: string;
  price: number;
  area: number;
  rooms: number;
  location: string;
  description: string;
  phone: string;
  screenshots: string[];
  crawledAt: Date;
}

export function createProperty(partial: Partial<Property>): Property {
  return {
    id: partial.id || '',
    title: partial.title || '',
    price: partial.price || 0,
    area: partial.area || 0,
    rooms: partial.rooms || 0,
    location: partial.location || '',
    description: partial.description || '',
    phone: partial.phone || '',
    screenshots: partial.screenshots || [],
    crawledAt: partial.crawledAt || new Date(),
  };
}