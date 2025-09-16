import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Alert, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, MapPin, Heart } from 'lucide-react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { useAuth } from '@/contexts/AuthContext';
import { LocationPicker } from '@/components/LocationPicker';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { supabase } from '@/lib/supabase';
import { Place } from '@/types/database';

const { width, height } = Dimensions.get('window');

export default function MapScreen() {
  const { user } = useAuth();
  const [selectedCountry, setSelectedCountry] = useState<string>();
  const [selectedState, setSelectedState] = useState<string>();
  const [selectedCity, setSelectedCity] = useState<string>();
  const [places, setPlaces] = useState<Place[]>([]);
  const [showAddPlace, setShowAddPlace] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mapRegion, setMapRegion] = useState({
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [newPlace, setNewPlace] = useState({
    name: '',
    description: '',
    category: '',
    latitude: '',
    longitude: '',
  });

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    fetchPlaces();
  }, [selectedCountry, selectedState, selectedCity]);

  const fetchPlaces = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('places')
        .select('*')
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

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      setPlaces(data || []);
    } catch (error) {
      console.error('Error fetching places:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddPlace = async () => {
    if (!newPlace.name || !newPlace.description || !newPlace.latitude || !newPlace.longitude) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    if (!selectedCountry) {
      Alert.alert('Error', 'Please select a location first');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('places').insert({
        name: newPlace.name,
        description: newPlace.description,
        category: newPlace.category || 'General',
        country: selectedCountry,
        state: selectedState,
        city: selectedCity,
        latitude: parseFloat(newPlace.latitude),
        longitude: parseFloat(newPlace.longitude),
        created_by: user?.id,
        published: true,
        images: [],
      });

      if (error) throw error;

      Alert.alert('Success', 'Place added successfully!');
      setNewPlace({ name: '', description: '', category: '', latitude: '', longitude: '' });
      setShowAddPlace(false);
      fetchPlaces();
    } catch (error) {
      Alert.alert('Error', 'Failed to add place');
      console.error('Error adding place:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToFavorites = async (placeId: string) => {
    try {
      const { error } = await supabase.from('favorites').insert({
        user_id: user?.id,
        place_id: placeId,
      });

      if (error) {
        if (error.code === '23505') { // Unique constraint violation
          Alert.alert('Info', 'This place is already in your favorites!');
        } else {
          throw error;
        }
      } else {
        Alert.alert('Success', 'Added to favorites!');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to add to favorites');
      console.error('Error adding to favorites:', error);
    }
  };

  const handleLocationChange = (country?: string, state?: string, city?: string) => {
    setSelectedCountry(country);
    setSelectedState(state);
    setSelectedCity(city);
    
    // Update map region based on selection
    if (city) {
      // Focus on city level
      setMapRegion({
        latitude: 37.78825, // This would be dynamic based on city
        longitude: -122.4324,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    } else if (state) {
      // Focus on state level
      setMapRegion({
        latitude: 37.78825,
        longitude: -122.4324,
        latitudeDelta: 0.5,
        longitudeDelta: 0.5,
      });
    } else if (country) {
      // Focus on country level
      setMapRegion({
        latitude: 37.78825,
        longitude: -122.4324,
        latitudeDelta: 5,
        longitudeDelta: 5,
      });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Map</Text>
        {isAdmin && (
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowAddPlace(true)}
          >
            <Plus size={24} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.content}>
        <LocationPicker
          selectedCountry={selectedCountry}
          selectedState={selectedState}
          selectedCity={selectedCity}
          onSelectionChange={handleLocationChange}
        />

        {/* MapTiler Map */}
        <View style={styles.mapContainer}>
          <MapView
            style={styles.map}
            region={mapRegion}
            onRegionChangeComplete={setMapRegion}
            showsUserLocation={true}
            showsMyLocationButton={true}
            provider={PROVIDER_GOOGLE}
          >
            {places.map((place) => (
              <Marker
                key={place.id}
                coordinate={{
                  latitude: place.latitude,
                  longitude: place.longitude,
                }}
                title={place.name}
                description={place.description}
              />
            ))}
          </MapView>
          <View style={styles.mapOverlay}>
            <Text style={styles.mapStats}>
              {places.length} places found
            </Text>
          </View>
        </View>

        {/* Places List */}
        <ScrollView style={styles.placesList} showsVerticalScrollIndicator={false}>
          {places.map((place) => (
            <Card key={place.id} style={styles.placeCard}>
              <View style={styles.placeHeader}>
                <View style={styles.placeInfo}>
                  <Text style={styles.placeName}>{place.name}</Text>
                  <Text style={styles.placeCategory}>{place.category}</Text>
                </View>
                <TouchableOpacity
                  style={styles.favoriteButton}
                  onPress={() => handleAddToFavorites(place.id)}
                >
                  <Heart size={20} color="#ccc" />
                </TouchableOpacity>
              </View>
              <Text style={styles.placeDescription}>{place.description}</Text>
              <Text style={styles.placeLocation}>
                {place.city}, {place.state}, {place.country}
              </Text>
            </Card>
          ))}
        </ScrollView>
      </View>

      {/* Add Place Modal */}
      <Modal visible={showAddPlace} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add New Place</Text>
            <TouchableOpacity onPress={() => setShowAddPlace(false)}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent}>
            <Input
              label="Place Name *"
              value={newPlace.name}
              onChangeText={(text) => setNewPlace({ ...newPlace, name: text })}
            />

            <Input
              label="Description *"
              value={newPlace.description}
              onChangeText={(text) => setNewPlace({ ...newPlace, description: text })}
              multiline
              numberOfLines={3}
            />

            <Input
              label="Category"
              value={newPlace.category}
              onChangeText={(text) => setNewPlace({ ...newPlace, category: text })}
              placeholder="e.g., Restaurant, Museum, Park"
            />

            <Input
              label="Latitude *"
              value={newPlace.latitude}
              onChangeText={(text) => setNewPlace({ ...newPlace, latitude: text })}
              keyboardType="numeric"
              placeholder="e.g., 40.7128"
            />

            <Input
              label="Longitude *"
              value={newPlace.longitude}
              onChangeText={(text) => setNewPlace({ ...newPlace, longitude: text })}
              keyboardType="numeric"
              placeholder="e.g., -74.0060"
            />

            <Button
              title="Add Place"
              onPress={handleAddPlace}
              loading={loading}
              size="lg"
              style={styles.addPlaceButton}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  addButton: {
    backgroundColor: '#000',
    borderRadius: 20,
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 24,
  },
  mapContainer: {
    height: 300,
    borderRadius: 12,
    marginBottom: 24,
    overflow: 'hidden',
  },
  map: {
    flex: 1,
  },
  mapOverlay: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  mapStats: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '500',
  },
  placesList: {
    flex: 1,
  },
  placeCard: {
    marginBottom: 16,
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
  favoriteButton: {
    padding: 4,
  },
  placeDescription: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 8,
  },
  placeLocation: {
    fontSize: 12,
    color: '#9ca3af',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  cancelButton: {
    fontSize: 16,
    color: '#6b7280',
  },
  modalContent: {
    flex: 1,
    padding: 24,
  },
  addPlaceButton: {
    marginTop: 24,
  },
});