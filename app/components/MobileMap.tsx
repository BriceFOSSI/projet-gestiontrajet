// components/MobileMap.tsx
import React from 'react';
import { StyleSheet } from 'react-native';
// import MapView, { Marker, Polyline } from 'react-native-maps';

interface Position {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
}

interface MobileMapProps {
  positions: Position[];
}

export default function MobileMap({ positions }: MobileMapProps) {
  const routeCoordinates = positions.map(pos => ({
    latitude: pos.latitude,
    longitude: pos.longitude,
  }));

  const getRegion = () => {
    if (positions.length === 0) {
      return {
        latitude: 45.5017,
        longitude: -73.5673,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      };
    }

    const lats = positions.map(p => p.latitude);
    const lngs = positions.map(p => p.longitude);
    
    return {
      latitude: (Math.max(...lats) + Math.min(...lats)) / 2,
      longitude: (Math.max(...lngs) + Math.min(...lngs)) / 2,
      latitudeDelta: (Math.max(...lats) - Math.min(...lats)) * 1.1 + 0.01,
      longitudeDelta: (Math.max(...lngs) - Math.min(...lngs)) * 1.1 + 0.01,
    };
  };

  return (
    // <MapView 
    //   style={styles.map}
    //   region={getRegion()}
    //   showsUserLocation={false}
    //   showsMyLocationButton={true}
    // >
    //   {/* Ligne du trajet */}
    //   {positions.length > 1 && (
    //     <Polyline
    //       coordinates={routeCoordinates}
    //       strokeColor="#6366F1"
    //       strokeWidth={4}
    //       lineCap="round"
    //       lineJoin="round"
    //     />
    //   )}

    //   {/* Marqueurs */}
    //   {positions.map((position, index) => (
    //     <Marker
    //       key={position.id}
    //       coordinate={{
    //         latitude: position.latitude,
    //         longitude: position.longitude,
    //       }}
    //       title={index === 0 ? 'Départ' : index === positions.length - 1 ? 'Arrivée' : `Point ${index + 1}`}
    //       description={new Date(position.timestamp).toLocaleString()}
    //       pinColor={index === 0 ? '#22C55E' : index === positions.length - 1 ? '#EF4444' : '#6366F1'}
    //     />
    //   ))}
    // </MapView>
    <a></a>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
});

