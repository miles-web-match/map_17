import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, Filter, Heart } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { LocationPicker } from '@/components/LocationPicker';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import { Place } from '@/types/database';

export default function PlacesScreen() {
  const { user } = useAuth();
  const [selectedCountry, setSelectedCountry] = useState<string>();
  const [selectedState, setSelectedState] = useState<string>();
  const [selectedCity, setSelectedCity] = useState<string>();
  const [places, setPlaces] = useState<Place[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'popular' | 'distance'>('newest');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchPlaces();
  }, [selectedCountry, selectedState, selectedCity, sortBy]);

  const fetchPlaces = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('places')
        .select(`
          *,
          favorites(count)
        `)
        .eq('published', true);

      if (selectedCountry) {
        query = query.eq('country', selectedCountry);
      }
      if (selectedState) {
        query = query.eq('state', selectedState);
      }
      if (selectedCity) {
        query = query.eq('city', selectedCity);
      }

      // Apply sorting
      switch (sortBy) {
        case 'newest':
          query = query.order('created_at', { ascending: false });
          break;
        case 'popular':
          // In a real implementation, you'd calculate favorites count
          query = query.order('created_at', { ascending: false });
          break;
        case 'distance':
          // In a real implementation, you'd calculate distance based on user location
          query = query.order('created_at', { ascending: false });
          break;
      }

      const { data, error } = await query;

      if (error) throw error;
      setPlaces(data || []);
    } catch (error) {
      console.error('Error fetching places:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredPlaces = places.filter(place =>
    place.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    place.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
    place.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleLocationChange = (country?: string, state?: string, city?: string) => {
    setSelectedCountry(country);
    setSelectedState(state);
    setSelectedCity(city);
  };

  const handleAddToFavorites = async (placeId: string) => {
    try {
      const { error } = await supabase.from('favorites').insert({
        user_id: user?.id,
        place_id: placeId,
      });

      if (error) {
        if (error.code === '23505') {
          console.log('Already in favorites');
        } else {
          throw error;
        }
      }
    } catch (error) {
      console.error('Error adding to favorites:', error);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Places</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Search */}
        <View style={styles.searchContainer}>
          <View style={styles.searchInputContainer}>
            <Search size={20} color="#9ca3af" style={styles.searchIcon} />
            <Input
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search places..."
              containerStyle={styles.searchInput}
            />
          </View>
        </View>

        {/* Location Filter */}
        <LocationPicker
          selectedCountry={selectedCountry}
          selectedState={selectedState}
          selectedCity={selectedCity}
          onSelectionChange={handleLocationChange}
        />

        {/* Sort Options */}
        <View style={styles.sortContainer}>
          <Text style={styles.sortLabel}>Sort by:</Text>
          <View style={styles.sortButtons}>
            {(['newest', 'popular', 'distance'] as const).map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.sortButton,
                  sortBy === option && styles.sortButtonActive,
                ]}
                onPress={() => setSortBy(option)}
              >
                <Text
                  style={[
                    styles.sortButtonText,
                    sortBy === option && styles.sortButtonTextActive,
                  ]}
                >
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Places List */}
        <View style={styles.placesList}>
          {filteredPlaces.map((place) => (
            <Card key={place.id} style={styles.placeCard}>
              {/* Thumbnail placeholder */}
              <View style={styles.thumbnail} />
              
              <View style={styles.placeContent}>
                <View style={styles.placeHeader}>
                  <View style={styles.placeInfo}>
                    <Text style={styles.placeName}>{place.name}</Text>
                    <Text style={styles.placeCategory}>{place.category}</Text>
                    <Text style={styles.placeLocation}>
                      {place.city && `${place.city}, `}
                      {place.state && `${place.state}, `}
                      {place.country}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.favoriteButton}
                    onPress={() => handleAddToFavorites(place.id)}
                  >
                    <Heart size={20} color="#ccc" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.placeDescription} numberOfLines={2}>
                  {place.description}
                </Text>

                <View style={styles.placeFooter}>
                  <Text style={styles.placeDate}>
                    Added {new Date(place.created_at).toLocaleDateString()}
                  </Text>
                  <Text style={styles.placeDistance}>
                    2.5 km away
                  </Text>
                </View>
              </View>
            </Card>
          ))}

          {filteredPlaces.length === 0 && !loading && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateText}>No places found</Text>
              <Text style={styles.emptyStateSubtext}>
                Try adjusting your search or location filters
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  content: {
    flex: 1,
    padding: 24,
  },
  searchContainer: {
    marginBottom: 16,
  },
  searchInputContainer: {
    position: 'relative',
  },
  searchIcon: {
    position: 'absolute',
    left: 16,
    top: 20,
    zIndex: 1,
  },
  searchInput: {
    marginBottom: 0,
  },
  sortContainer: {
    marginBottom: 24,
  },
  sortLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  sortButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  sortButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f9fafb',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  sortButtonActive: {
    backgroundColor: '#000',
  },
  sortButtonText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  sortButtonTextActive: {
    color: '#fff',
  },
  placesList: {
    gap: 16,
  },
  placeCard: {
    padding: 0,
    overflow: 'hidden',
  },
  thumbnail: {
    height: 120,
    backgroundColor: '#f3f4f6',
  },
  placeContent: {
    padding: 16,
  },
  placeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  placeInfo: {
    flex: 1,
  },
  placeName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  placeCategory: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  placeLocation: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  favoriteButton: {
    padding: 4,
  },
  placeDescription: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 12,
  },
  placeFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  placeDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
  placeDistance: {
    fontSize: 12,
    color: '#9ca3af',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 8,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
  },
});