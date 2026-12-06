import { useParams } from 'react-router'
import { ShareReportOverview } from './ShareReportOverview.jsx'
import { ShareVideoDetail } from './ShareVideoDetail.jsx'

export function ShareManagerPage() {
  const { videoId } = useParams()
  return videoId ? <ShareVideoDetail key={videoId} /> : <ShareReportOverview />
}
