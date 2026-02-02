import { useState, useEffect, useRef, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { MapPin, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AddressSuggestion {
  display_name: string;
  lat: string;
  lon: string;
  address: {
    house_number?: string;
    road?: string;
    suburb?: string;
    city?: string;
    town?: string;
    state?: string;
    postcode?: string;
    country?: string;
  };
}

interface ParsedAddress {
  fullAddress: string;
  streetNumber: string;
  streetName: string;
  suburb: string;
  state: string;
  postcode: string;
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onAddressSelect?: (address: ParsedAddress) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function AddressAutocomplete({
  value,
  onChange,
  onAddressSelect,
  placeholder = 'Start typing an address...',
  className,
  disabled = false,
}: AddressAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const searchAddress = useCallback(async (query: string) => {
    if (query.length < 3) {
      setSuggestions([]);
      return;
    }

    setLoading(true);
    try {
      // Use OpenStreetMap Nominatim API (free, no API key required)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?` +
        new URLSearchParams({
          q: query,
          format: 'json',
          addressdetails: '1',
          countrycodes: 'au', // Restrict to Australia
          limit: '5',
        }),
        {
          headers: {
            'Accept': 'application/json',
            // Nominatim requires a User-Agent header
            'User-Agent': 'BuildMatch/1.0',
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setSuggestions(data);
        if (data.length > 0) {
          setOpen(true);
        }
      }
    } catch (error) {
      console.error('Address search error:', error);
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      searchAddress(value);
    }, 300);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [value, searchAddress]);

  const handleSelect = (suggestion: AddressSuggestion) => {
    const addr = suggestion.address;
    
    const parsedAddress: ParsedAddress = {
      fullAddress: suggestion.display_name,
      streetNumber: addr.house_number || '',
      streetName: addr.road || '',
      suburb: addr.suburb || addr.city || addr.town || '',
      state: addr.state || '',
      postcode: addr.postcode || '',
    };

    // Create a clean address string
    const streetParts = [parsedAddress.streetNumber, parsedAddress.streetName]
      .filter(Boolean)
      .join(' ');
    
    const cleanAddress = [streetParts, parsedAddress.suburb, parsedAddress.state, parsedAddress.postcode]
      .filter(Boolean)
      .join(', ');

    onChange(cleanAddress || suggestion.display_name);
    onAddressSelect?.(parsedAddress);
    setOpen(false);
    setSuggestions([]);
  };

  const formatSuggestion = (suggestion: AddressSuggestion) => {
    const addr = suggestion.address;
    const parts = [];
    
    if (addr.house_number || addr.road) {
      parts.push([addr.house_number, addr.road].filter(Boolean).join(' '));
    }
    if (addr.suburb || addr.city || addr.town) {
      parts.push(addr.suburb || addr.city || addr.town);
    }
    if (addr.state) {
      parts.push(addr.state);
    }
    
    return parts.join(', ') || suggestion.display_name;
  };

  return (
    <Popover open={open && suggestions.length > 0} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={cn('pl-9 pr-8', className)}
            disabled={disabled}
            autoComplete="off"
          />
          {loading && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
          )}
        </div>
      </PopoverTrigger>
      <PopoverContent 
        className="w-[var(--radix-popover-trigger-width)] p-0 bg-popover border shadow-lg z-50" 
        align="start"
        sideOffset={4}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <Command>
          <CommandList>
            <CommandEmpty>No addresses found</CommandEmpty>
            <CommandGroup>
              {suggestions.map((suggestion, index) => (
                <CommandItem
                  key={`${suggestion.lat}-${suggestion.lon}-${index}`}
                  value={suggestion.display_name}
                  onSelect={() => handleSelect(suggestion)}
                  className="cursor-pointer flex items-start gap-2 py-3"
                >
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <span className="text-sm">{formatSuggestion(suggestion)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
