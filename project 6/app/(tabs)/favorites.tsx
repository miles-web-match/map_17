import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Heart, Trash2, ChartBar as BarChart3 } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { supabase } from '@/lib/supabase';
import { Favorite, Place } from '@/types/database';

interface FavoriteWithPlace extends Favorite {
  place: Place;
}

interface GlobalStats {
  total_favorites: number;
  most_favorited_places: Array<{
    place_id: string;
    place_name: string;
    favorites_count: number;
  }>;
}

export default function FavoritesScreen() {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteWithPlace[]>([]);
  const [globalStats, setGlobalStats] = useState<GlobalStats | null>(null);
  const [loading, setLoading] = useState(true);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (isAdmin) {
      fetchGlobalStats();
    } else {
      fetchUserFavorites();
    }
  }, [isAdmin]);

  const fetchUserFavorites = async () => {
    try {
      const { data, error } = await supabase
        .from('favorites')
        .select(`
          *,
          place:places(*)
        `)
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setFavorites(data || []);
    } catch (error) {
      console.error('Error fetching favorites:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchGlobalStats = async () => {
    try {
      // Get total favorites count
      const { count: totalFavorites } = await supabase
        .from('favorites')
        .select('*', { count: 'exact', head: true });

      // Get most favorited places
      const { data: mostFavorited } = await supabase
        .from('favorites')
        .select(`
          place_id,
          places(name)
        `)
        .limit(10);

      // Process most favorited places
      const placesCounts: Record<string, { name: string; count: number }> = {};
      mostFavorited?.forEach(fav => {
        const placeId = fav.place_id;
        const placeName = (fav.places as any)?.name || 'Unknown';
        
        if (!placesCounts[placeId]) {
          placesCounts[placeId] = { name: placeName, count: 0 };
        }
        placesCounts[placeId].count++;
      });

      const mostFavoritedPlaces = Object.entries(placesCounts)
        .map(([placeId, data]) => ({
          place_id: placeId,
          place_name: data.name,
          favorites_count: data.count,
        }))
        .sort((a, b) => b.favorites_count - a.favorites_count)
        .slice(0, 5);

      setGlobalStats({
        total_favorites: totalFavorites || 0,
        most_favorited_places: mostFavoritedPlaces,
      });
    } catch (error) {
      console.error('Error fetching global stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const removeFavorite = async (favoriteId: string) => {
    Alert.alert(
      'Remove Favorite',
      'Are you sure you want to remove this place from your favorites?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('favorites')
                .delete()
                .eq('id', favoriteId);

              if (error) throw error;
              
              setFavorites(favorites.filter(fav => fav.id !== favoriteId));
            } catch (error) {
              Alert.alert('Error', 'Failed to remove favorite');
              console.error('Error removing favorite:', error);
            }
          },
        },
      ]
    );
  };

  if (isAdmin) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Global Favorites</Text>
        </View>

        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {globalStats && (
            <>
              <Card style={styles.statsCard}>
                <View style={styles.statsHeader}>
                  <BarChart3 size={24} color="#000" />
                  <Text style={styles.statsTitle}>Statistics</Text>
                </View>
                <View style={styles.statsGrid}>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{globalStats.total_favorites}</Text>
                    <Text style={styles.statLabel}>Total Favorites</Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={styles.statNumber}>{globalStats.most_favorited_places.length}</Text>
                    <Text style={styles.statLabel}>Popular Places</Text>
                  </View>
                </View>
              </Card>

              <Text style={styles.sectionTitle}>Most Favorited Places</Text>
              {globalStats.most_favorited_places.map((place, index) => (
                <Card key={place.place_id} style={styles.popularPlaceCard}>
                  <View style={styles.popularPlaceHeader}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>{index + 1}</Text>
                    </View>
                    <View style={styles.popularPlaceInfo}>
                      <Text style={styles.popularPlaceName}>{place.place_name}</Text>
                      <Text style={styles.popularPlaceStats}>
                        {place.favorites_count} favorites
                      </Text>
                    </View>
                  </View>
                </Card>
              ))}
            </>
          )}

          {!globalStats && !loading && (
            <Card style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No Data Available</Text>
              <Text style={styles.emptyText}>
                No favorite statistics are available at the moment.
              </Text>
            </Card>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Favorites</Text>
        <Text style={styles.count}>{favorites.length} places</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {favorites.map((favorite) => (
          <Card key={favorite.id} style={styles.favoriteCard}>
            {/* Thumbnail placeholder */}
            <View style={styles.thumbnail} />
            
            <View style={styles.favoriteContent}>
              <View style={styles.favoriteHeader}>
                <View style={styles.favoriteInfo}>
                  <Text style={styles.favoriteName}>{favorite.place.name}</Text>
                  <Text style={styles.favoriteCategory}>{favorite.place.category}</Text>
                  <Text style={styles.favoriteLocation}>
                    {favorite.place.city && `${favorite.place.city}, `}
                    {favorite.place.state && `${favorite.place.state}, `}
                    {favorite.place.country}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => removeFavorite(favorite.id)}
                >
                  <Trash2 size={20} color="#ef4444" />
                </TouchableOpacity>
              </View>

              <Text style={styles.favoriteDescription} numberOfLines={2}>
                {favorite.place.description}
              </Text>

              <Text style={styles.favoriteDate}>
                Added {new Date(favorite.created_at).toLocaleDateString()}
              </Text>
            </View>
          </Card>
        ))}

        {favorites.length === 0 && !loading && (
          <Card style={styles.emptyCard}>
            <Heart size={48} color="#d1d5db" />
            <Text style={styles.emptyTitle}>No Favorites Yet</Text>
            <Text style={styles.emptyText}>
              Start exploring and add places to your favorites to see them here.
            </Text>
            <Button
              title="Explore Places"
              onPress={() => {/* Navigate to places tab */}}
              style={styles.exploreButton}
            />
          </Card>
        )}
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
  count: {
    fontSize: 14,
    color: '#6b7280',
  },
  content: {
    flex: 1,
    padding: 24,
  },
  favoriteCard: {
    marginBottom: 16,
    padding: 0,
    overflow: 'hidden',
  },
  thumbnail: {
    height: 120,
    backgroundColor: '#f3f4f6',
  },
  favoriteContent: {
    padding: 16,
  },
  favoriteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  favoriteInfo: {
    flex: 1,
  },
  favoriteName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
  },
  favoriteCategory: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  favoriteLocation: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  removeButton: {
    padding: 4,
  },
  favoriteDescription: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    marginBottom: 8,
  },
  favoriteDate: {
    fontSize: 12,
    color: '#9ca3af',
  },
  statsCard: {
    marginBottom: 24,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginLeft: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 24,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '700',
    color: '#000',
  },
  statLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 16,
  },
  popularPlaceCard: {
    marginBottom: 12,
  },
  popularPlaceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rankBadge: {
    backgroundColor: '#000',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  popularPlaceInfo: {
    flex: 1,
  },
  popularPlaceName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  popularPlaceStats: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 2,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  exploreButton: {
    paddingHorizontal: 24,
  },
});