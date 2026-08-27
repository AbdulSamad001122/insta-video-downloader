import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, TouchableOpacity, Alert, TextInput } from 'react-native';
import { useShareIntent } from 'expo-share-intent';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';

export default function App() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();
  const [status, setStatus] = useState('Ready to download');
  const [isDownloading, setIsDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [manualUrl, setManualUrl] = useState('');

  // Replace this with your Vercel deployment URL (e.g., https://your-project.vercel.app/api/extract)
  // Or your local IP when testing locally: "http://192.168.1.XX:8000/api/extract"
  const [backendUrl, setBackendUrl] = useState('http://localhost:8000/api/extract');

  useEffect(() => {
    if (hasShareIntent && shareIntent.value) {
      handleSharedLink(shareIntent.value);
      resetShareIntent(); // Clear intent so it doesn't trigger again on reload
    }
  }, [hasShareIntent, shareIntent]);

  const handleSharedLink = (text) => {
    // Extract link from shared text
    const regExp = /(https?:\/\/[^\s]+)/;
    const match = text.match(regExp);
    if (match) {
      const cleanUrl = match[0];
      setStatus(`Link received: ${cleanUrl}`);
      startDownload(cleanUrl);
    } else {
      setStatus('Invalid link received.');
    }
  };

  const startDownload = async (url) => {
    if (isDownloading) return;

    // Ask for Media Library permissions
    const { status: mediaPermission } = await MediaLibrary.requestPermissionsAsync();
    if (mediaPermission !== 'granted') {
      setStatus('Permission to access photos library was denied.');
      Alert.alert('Permission Denied', 'Please grant photos library permissions to save videos.');
      return;
    }

    setIsDownloading(true);
    setStatus('Extracting direct video link...');
    setProgress(0);

    try {
      // Step 1: Call Vercel backend to get direct CDN download URL
      const response = await fetch(`${backendUrl}?url=${encodeURIComponent(url)}`);
      if (!response.ok) {
        throw new Error('Failed to resolve Instagram video from backend.');
      }
      const data = await response.json();
      
      if (!data.video_url) {
        throw new Error('Could not retrieve direct video stream link.');
      }

      setStatus('Downloading video from Instagram CDN...');

      // Step 2: Download directly from CDN to local cache
      const localFileUri = `${FileSystem.documentDirectory}instagram_${Date.now()}.mp4`;
      
      const downloadResumable = FileSystem.createDownloadResumable(
        data.video_url,
        localFileUri,
        {},
        (downloadProgress) => {
          const progressPercentage = downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite;
          setProgress(progressPercentage);
          setStatus(`Downloading: ${(progressPercentage * 100).toFixed(0)}%`);
        }
      );

      const downloadResult = await downloadResumable.downloadAsync();
      
      if (downloadResult && downloadResult.uri) {
        setStatus('Saving video to gallery...');
        // Step 3: Save local file to Photos Gallery
        await MediaLibrary.saveToLibraryAsync(downloadResult.uri);
        setStatus('Success! Video saved to your gallery.');
        Alert.alert('Success', 'Video saved to gallery!');
      } else {
        throw new Error('Download failed to save locally.');
      }
    } catch (e) {
      console.error(e);
      setStatus(`Error: ${e.message}`);
      Alert.alert('Download Error', e.message);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Insta Downloader</Text>
      <Text style={styles.status}>{status}</Text>
      
      {isDownloading && (
        <View style={styles.progressContainer}>
          <ActivityIndicator size="large" color="#e91e63" />
          <Text style={styles.progressText}>{(progress * 100).toFixed(0)}%</Text>
        </View>
      )}

      <View style={styles.manualInputContainer}>
        <TextInput
          style={styles.input}
          placeholder="Or paste Instagram link here..."
          value={manualUrl}
          onChangeText={setManualUrl}
          placeholderTextColor="#999"
        />
        <TouchableOpacity 
          style={styles.button} 
          onPress={() => {
            if (manualUrl) {
              handleSharedLink(manualUrl);
              setManualUrl('');
            }
          }}
        >
          <Text style={styles.buttonText}>Download</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.settingsContainer}>
        <Text style={styles.settingsLabel}>Backend Endpoint URL:</Text>
        <TextInput
          style={styles.settingsInput}
          value={backendUrl}
          onChangeText={setBackendUrl}
          placeholder="http://localhost:8000/api/extract"
          placeholderTextColor="#999"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#e91e63',
    marginBottom: 20,
  },
  status: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  progressText: {
    marginTop: 10,
    fontSize: 16,
    fontWeight: 'bold',
    color: '#e91e63',
  },
  manualInputContainer: {
    width: '100%',
    marginTop: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#303030',
    marginBottom: 10,
  },
  button: {
    backgroundColor: '#e91e63',
    padding: 15,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  settingsContainer: {
    width: '100%',
    marginTop: 40,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    paddingTop: 20,
  },
  settingsLabel: {
    fontSize: 12,
    color: '#777',
    marginBottom: 5,
  },
  settingsInput: {
    borderWidth: 1,
    borderColor: '#eee',
    borderRadius: 6,
    padding: 8,
    fontSize: 14,
    color: '#666',
    backgroundColor: '#fafafa',
  },
});
