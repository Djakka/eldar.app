import { Image, type ImageProps } from 'expo-image';
import { mediaUrl } from '../services/api';
type Props = {
 uri: string; token?: string; protectedMedia?: boolean;
 style?: ImageProps['style']; contentFit?: ImageProps['contentFit'];
 onLoad?: () => void; onError?: () => void;
};
// expo-image forwards request headers on Android, iOS and web. Never start a
// protected request before the token is available or cache private media.
export default function StatusMediaImage({ uri, token, protectedMedia = true, style, contentFit = 'cover', onLoad, onError }: Props) {
 const source = protectedMedia && !token ? null : {
   uri: mediaUrl(uri),
   ...(protectedMedia ? { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' } } : {}),
 };
 return <Image source={source} style={style} contentFit={contentFit} cachePolicy={protectedMedia ? 'none' : 'memory-disk'} recyclingKey={uri} onLoad={onLoad} onError={onError}/>;
}
