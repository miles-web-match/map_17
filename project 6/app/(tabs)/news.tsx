import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RefreshCw, Sparkles } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { LocationPicker } from '@/components/LocationPicker';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { supabase } from '@/lib/supabase';
import { NewsItem } from '@/types/database';

interface TopSpot {
  rank: number;
  title: string;
  description: string;
}

export default function NewsScreen() {
  const { user } = useAuth();
  const [selectedCountry, setSelectedCountry] = useState<string>();
  const [selectedState, setSelectedState] = useState<string>();
  const [selectedCity, setSelectedCity] = useState<string>();
  const [category, setCategory] = useState<string>('general');
  const [newsData, setNewsData] = useState<NewsItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    if (selectedCountry) {
      fetchNews();
    }
  }, [selectedCountry, selectedState, selectedCity, category]);

  const fetchNews = async () => {
    setLoading(true);
    try {
      const region = [selectedCity, selectedState, selectedCountry].filter(Boolean).join(', ');
      
      const { data, error } = await supabase
        .from('news')
        .select('*')
        .eq('region', region)
        .eq('category', category)
        .gt('ttl', new Date().toISOString())
        .order('generated_at', { ascending: false })
        .limit(1)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (data) {
        setNewsData(data);
      } else {
        // Generate new news if none exists or cache expired
        await generateNews();
      }
    } catch (error) {
      console.error('Error fetching news:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateNews = async () => {
    if (!selectedCountry) return;

    setRegenerating(true);
    try {
      const region = [selectedCity, selectedState, selectedCountry].filter(Boolean).join(', ');
      
      // Mock AI-generated content
      const mockTop10: TopSpot[] = [
        {
          rank: 1,
          title: `Historic Center of ${selectedCity || selectedState || selectedCountry}`,
          description: 'A stunning historic district featuring beautiful architecture, rich cultural heritage, and vibrant local markets. Perfect for exploring on foot with numerous cafes and shops.'
        },
        {
          rank: 2,
          title: `${selectedCountry} National Museum`,
          description: 'World-class museum showcasing the rich history and cultural artifacts of the region. Features interactive exhibits and guided tours available in multiple languages.'
        },
        {
          rank: 3,
          title: `Scenic Waterfront District`,
          description: 'Beautiful waterfront area with stunning views, perfect for romantic walks and photography. Features several excellent restaurants with outdoor seating.'
        },
        {
          rank: 4,
          title: `Central Park and Gardens`,
          description: 'Expansive green space in the heart of the city, ideal for picnics and outdoor activities. Features beautiful botanical gardens and peaceful walking paths.'
        },
        {
          rank: 5,
          title: `Traditional Market Square`,
          description: 'Bustling marketplace where locals shop for fresh produce and handmade crafts. Great place to experience authentic local culture and try regional specialties.'
        },
        {
          rank: 6,
          title: `Art Gallery District`,
          description: 'Trendy neighborhood filled with contemporary art galleries, studios, and creative spaces. Perfect for art enthusiasts and cultural experiences.'
        },
        {
          rank: 7,
          title: `Observation Tower`,
          description: 'Iconic tower offering panoramic views of the entire city and surrounding landscape. Features a revolving restaurant at the top level.'
        },
        {
          rank: 8,
          title: `Cultural Heritage Center`,
          description: 'Interactive center celebrating local traditions, customs, and folklore. Offers workshops, performances, and educational programs for visitors.'
        },
        {
          rank: 9,
          title: `Riverside Walking Trail`,
          description: 'Picturesque trail following the river through the city, perfect for jogging, cycling, or leisurely walks. Features several rest areas and scenic viewpoints.'
        },
        {
          rank: 10,
          title: `Local Food District`,
          description: 'Culinary hotspot featuring the best local restaurants, food trucks, and specialty eateries. Must-visit destination for food lovers and culinary adventures.'
        }
      ];

      // Cache expiry: 24 hours from now
      const ttl = new Date();
      ttl.setHours(ttl.getHours() + 24);

      const { data, error } = await supabase
        .from('news')
        .insert({
          region,
          category,
          top10_json: mockTop10,
          generated_at: new Date().toISOString(),
          ttl: ttl.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      setNewsData(data);
      Alert.alert('Success', 'Fresh travel insights generated!');
    } catch (error) {
      Alert.alert('Error', 'Failed to generate news content');
      console.error('Error generating news:', error);
    } finally {
      setRegenerating(false);
    }
  };

  const handleLocationChange = (country?: string, state?: string, city?: string) => {
    setSelectedCountry(country);
    setSelectedState(state);
    setSelectedCity(city);
    setNewsData(null);
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>AI Travel News</Text>
        {isAdmin && selectedCountry && (
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={generateNews}
            disabled={regenerating}
          >
            <RefreshCw size={20} color="#fff" />
          </TouchableOpacity>
        )}
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Location Picker */}
        <LocationPicker
          selectedCountry={selectedCountry}
          selectedState={selectedState}
          selectedCity={selectedCity}
          onSelectionChange={handleLocationChange}
        />

        {/* Category Filter */}
        <View style={styles.categoryContainer}>
          <Text style={styles.categoryLabel}>Category:</Text>
          <View style={styles.categoryButtons}>
            {['general', 'culture', 'nature', 'food', 'entertainment'].map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryButton,
                  category === cat && styles.categoryButtonActive,
                ]}
                onPress={() => setCategory(cat)}
              >
                <Text
                  style={[
                    styles.categoryButtonText,
                    category === cat && styles.categoryButtonTextActive,
                  ]}
                >
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* News Content */}
        {!selectedCountry && (
          <Card style={styles.placeholderCard}>
            <View style={styles.placeholderContent}>
              <Sparkles size={48} color="#d1d5db" />
              <Text style={styles.placeholderTitle}>Select a Location</Text>
              <Text style={styles.placeholderText}>
                Choose a country, state, or city to discover the top 10 tourist spots powered by AI
              </Text>
            </View>
          </Card>
        )}

        {selectedCountry && newsData && (
          <View style={styles.newsContent}>
            <View style={styles.newsHeader}>
              <Text style={styles.newsTitle}>
                Top 10 Tourist Spots in {[selectedCity, selectedState, selectedCountry].filter(Boolean).join(', ')}
              </Text>
              <Text style={styles.newsSubtitle}>
                Last updated: {new Date(newsData.generated_at).toLocaleDateString()}
              </Text>
            </View>

            {newsData.top10_json.map((spot: TopSpot) => (
              <Card key={spot.rank} style={styles.spotCard}>
                <View style={styles.spotHeader}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankText}>{spot.rank}</Text>
                  </View>
                  <Text style={styles.spotTitle}>{spot.title}</Text>
                </View>
                <Text style={styles.spotDescription}>{spot.description}</Text>
              </Card>
            ))}
          </View>
        )}

        {selectedCountry && !newsData && !loading && (
          <Card style={styles.generateCard}>
            <View style={styles.generateContent}>
              <Sparkles size={32} color="#6b7280" />
              <Text style={styles.generateTitle}>Generate AI Insights</Text>
              <Text style={styles.generateText}>
                Get AI-powered travel recommendations for {[selectedCity, selectedState, selectedCountry].filter(Boolean).join(', ')}
              </Text>
              <Button
                title="Generate Top 10 Spots"
                onPress={generateNews}
                loading={regenerating}
                style={styles.generateButton}
              />
            </View>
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
  refreshButton: {
    backgroundColor: '#000',
    borderRadius: 20,
    padding: 8,
  },
  content: {
    flex: 1,
    padding: 24,
  },
  categoryContainer: {
    marginBottom: 24,
  },
  categoryLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  categoryButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  categoryButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f9fafb',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  categoryButtonActive: {
    backgroundColor: '#000',
  },
  categoryButtonText: {
    fontSize: 14,
    color: '#6b7280',
    fontWeight: '500',
  },
  categoryButtonTextActive: {
    color: '#fff',
  },
  placeholderCard: {
    paddingVertical: 48,
  },
  placeholderContent: {
    alignItems: 'center',
  },
  placeholderTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
    marginBottom: 8,
  },
  placeholderText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
  },
  newsContent: {
    gap: 16,
  },
  newsHeader: {
    alignItems: 'center',
    marginBottom: 8,
  },
  newsTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#000',
    textAlign: 'center',
    marginBottom: 8,
  },
  newsSubtitle: {
    fontSize: 12,
    color: '#9ca3af',
  },
  spotCard: {
    borderLeftWidth: 3,
    borderLeftColor: '#000',
  },
  spotHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  rankBadge: {
    backgroundColor: '#000',
    borderRadius: 12,
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  rankText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  spotTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    flex: 1,
  },
  spotDescription: {
    fontSize: 14,
    color: '#4b5563',
    lineHeight: 20,
    paddingLeft: 36,
  },
  generateCard: {
    paddingVertical: 32,
  },
  generateContent: {
    alignItems: 'center',
  },
  generateTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginTop: 16,
    marginBottom: 8,
  },
  generateText: {
    fontSize: 14,
    color: '#6b7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  generateButton: {
    paddingHorizontal: 32,
  },
});